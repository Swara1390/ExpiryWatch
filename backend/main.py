from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form, Response, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from sqlalchemy import func
from sqlalchemy.orm import Session
from datetime import datetime, date
import uuid
import logging
import threading

import models, schemas, auth, ocr, tasks
from database import engine, get_db, Base, SessionLocal
from config import settings
from security import SecurityHeadersMiddleware, validate_upload, sanitise_filename
from auth import validate_password_strength, cleanup_expired_sessions

# ── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("expirytrack")

# ── Rate limiter ──────────────────────────────────────────────────────────────
limiter = Limiter(key_func=get_remote_address, default_limits=[settings.RATE_LIMIT_API])

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="ExpiryTrack API",
    # Hide detailed errors from clients in all responses
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
)

# Register rate-limit error handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Security headers on every response
app.add_middleware(SecurityHeadersMiddleware)

# CORS — only our frontend origin
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Startup ───────────────────────────────────────────────────────────────────
def _background_startup():
    """Run DB table creation, session cleanup, and initial expiry check without blocking $PORT bind."""
    try:
        models.Base.metadata.create_all(bind=engine)
        logger.info("[startup] Database tables verified.")
    except Exception as exc:
        logger.error(f"[startup] Database initialization failed: {exc}")
        return

    db = SessionLocal()
    try:
        count = cleanup_expired_sessions(db)
        if count:
            logger.info(f"[startup] Purged {count} expired session(s).")
    except Exception as exc:
        logger.error(f"[startup] Session cleanup failed: {exc}")
    finally:
        db.close()

    try:
        tasks.check_expiries(send_notifications=datetime.now().hour >= 12)
    except Exception as exc:
        logger.error(f"[startup] Initial expiry check failed: {exc}")

    try:
        ocr._get_ocr_engine()
        logger.info("[startup] OCR engine pre-warmed.")
    except Exception as exc:
        logger.warning(f"[startup] OCR pre-warm skipped: {exc}")


@app.on_event("startup")
def startup_event():
    tasks.start_scheduler()
    threading.Thread(target=_background_startup, daemon=True).start()
    logger.info("[startup] ExpiryTrack backend ready.")


# ── Auth endpoints ────────────────────────────────────────────────────────────

@app.post("/api/signup", response_model=schemas.UserResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def signup(request: Request, user: schemas.UserCreate, response: Response, db: Session = Depends(get_db)):
    # Validate password strength
    validate_password_strength(user.password)

    clean_email = user.email.strip().lower()
    db_user = db.query(models.User).filter(func.lower(models.User.email) == clean_email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = auth.get_password_hash(user.password)
    new_user = models.User(email=clean_email, hashed_password=hashed_password)
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    session_id = auth.create_session(db, new_user.id)
    response.set_cookie(
        key="session_id",
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=auth.IS_SECURE_COOKIE,
        max_age=7 * 24 * 3600,
    )
    new_user.session_id = session_id
    logger.info(f"[signup] New user registered: {clean_email}")
    return new_user


@app.post("/api/login", response_model=schemas.LoginResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def login(request: Request, user: schemas.UserCreate, response: Response, db: Session = Depends(get_db)):
    clean_email = user.email.strip().lower()
    db_user = db.query(models.User).filter(func.lower(models.User.email) == clean_email).first()

    # Constant-time comparison to prevent user-enumeration
    if not db_user or not auth.verify_password(user.password, db_user.hashed_password):
        logger.warning(f"[login] Failed attempt for: {clean_email}")
        raise HTTPException(status_code=401, detail="Incorrect email or password")

    session_id = auth.create_session(db, db_user.id)
    response.set_cookie(
        key="session_id",
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=auth.IS_SECURE_COOKIE,
        max_age=7 * 24 * 3600,
    )
    logger.info(f"[login] User authenticated: {clean_email}")
    return {
        "message": "Logged in successfully",
        "user": {
            "id": db_user.id,
            "email": db_user.email,
            "created_at": db_user.created_at,
            "session_id": session_id,
        },
        "session_id": session_id,
    }


@app.post("/api/logout")
def logout(response: Response, request: Request, db: Session = Depends(get_db)):
    session_id = request.cookies.get("session_id")
    if not session_id:
        auth_header = request.headers.get("Authorization")
        if auth_header:
            session_id = auth_header.removeprefix("Bearer ").strip()

    if session_id:
        db_session = db.query(models.Session).filter(models.Session.id == session_id).first()
        if db_session:
            db.delete(db_session)
            db.commit()

    response.delete_cookie("session_id", httponly=True, samesite="lax", secure=auth.IS_SECURE_COOKIE)
    return {"message": "Logged out successfully"}


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# ── Document extraction ───────────────────────────────────────────────────────

@app.post("/api/extract", response_model=schemas.ExtractionResult)
@limiter.limit(settings.RATE_LIMIT_UPLOAD)
async def extract_document(
    request: Request,
    file: UploadFile = File(...),
    current_user: models.User = Depends(auth.get_current_user),
):
    file_bytes = await file.read()

    # Full validation: size + extension + declared MIME + magic bytes
    validate_upload(file_bytes, file.filename or "upload", file.content_type or "")

    safe_name = sanitise_filename(file.filename or "upload")
    logger.info(f"[extract] User {current_user.email} uploading: {safe_name}")

    try:
        result = ocr.extract_expiry_info_vision(file_bytes, safe_name)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))

    expiry_dt = None
    if result["expiry_date"]:
        try:
            expiry_dt = datetime.strptime(result["expiry_date"], "%Y-%m-%d").date()
        except ValueError:
            pass

    return schemas.ExtractionResult(
        document_type=result["document_type"],
        expiry_date=expiry_dt,
    )


# ── Documents CRUD ────────────────────────────────────────────────────────────

@app.post("/api/documents", response_model=schemas.DocumentResponse)
def create_document(
    doc: schemas.DocumentCreate,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    # Validate document_type length
    if len(doc.document_type.strip()) < 2 or len(doc.document_type) > 100:
        raise HTTPException(status_code=422, detail="Document name must be between 2 and 100 characters.")

    days_remaining = (doc.expiry_date - date.today()).days
    if days_remaining < 0:
        doc_status = "Expired"
    elif days_remaining <= 7:
        doc_status = "Urgent"
    elif days_remaining <= 30:
        doc_status = "Upcoming"
    else:
        doc_status = "Safe"

    new_doc = models.Document(
        user_id=current_user.id,
        document_type=doc.document_type.strip()[:100],
        expiry_date=doc.expiry_date,
        status=doc_status,
    )
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)

    logger.info(f"[documents] User {current_user.email} added: {new_doc.document_type}")
    return schemas.DocumentResponse(
        id=new_doc.id,
        document_type=new_doc.document_type,
        expiry_date=new_doc.expiry_date,
        user_id=new_doc.user_id,
        status=new_doc.status,
        created_at=new_doc.created_at,
        days_remaining=days_remaining,
    )


@app.get("/api/documents", response_model=list[schemas.DocumentResponse])
def get_documents(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
    skip: int = 0,
    limit: int = 100,
):
    # Paginated + scoped strictly to the authenticated user
    limit = min(limit, 200)   # hard cap
    docs = (
        db.query(models.Document)
        .filter(models.Document.user_id == current_user.id)
        .offset(skip)
        .limit(limit)
        .all()
    )
    today = date.today()
    return [
        schemas.DocumentResponse(
            id=d.id,
            document_type=d.document_type,
            expiry_date=d.expiry_date,
            user_id=d.user_id,
            status=d.status,
            created_at=d.created_at,
            days_remaining=(d.expiry_date - today).days,
        )
        for d in docs
    ]


@app.delete("/api/documents/{doc_id}")
def delete_document(
    doc_id: int,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(get_db),
):
    # Always scope to current user — prevents IDOR attacks
    doc = (
        db.query(models.Document)
        .filter(
            models.Document.id == doc_id,
            models.Document.user_id == current_user.id,
        )
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    logger.info(f"[documents] User {current_user.email} deleted doc id={doc_id}")
    db.delete(doc)
    db.commit()
    return {"message": "Document deleted"}


# ── Serve built React frontend (single-service deployment) ────────────────────
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


@app.get("/{full_path:path}")
def serve_spa(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    index_file = FRONTEND_DIST / "index.html"
    if index_file.is_file():
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail="Frontend build not found")
