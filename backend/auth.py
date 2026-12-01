import os
import bcrypt
from fastapi import Request, HTTPException, status, Depends
from sqlalchemy.orm import Session
from database import get_db
import models
import secrets
import datetime
import re

IS_SECURE_COOKIE = bool(os.getenv("RENDER") or os.getenv("ENVIRONMENT") == "production")

# ── Password strength ────────────────────────────────────────────────────────

MIN_PASSWORD_LENGTH = 8
PASSWORD_PATTERN = re.compile(
    r'^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$'
)

def validate_password_strength(password: str) -> None:
    """Raise HTTPException if password does not meet strength requirements."""
    if len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters."
        )
    if not PASSWORD_PATTERN.match(password):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must contain at least one uppercase letter, one lowercase letter, and one digit."
        )

# ── Hashing ──────────────────────────────────────────────────────────────────

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        if not plain_password or not hashed_password:
            return False
        plain_bytes = plain_password.encode("utf-8")
        if len(plain_bytes) > 72:
            return False
        hash_bytes = (
            hashed_password.encode("utf-8")
            if isinstance(hashed_password, str)
            else hashed_password
        )
        return bcrypt.checkpw(plain_bytes, hash_bytes)
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)   # increased from default 10
    return bcrypt.hashpw(password.encode("utf-8")[:72], salt).decode("utf-8")

# ── Sessions ─────────────────────────────────────────────────────────────────

SESSION_LIFETIME_DAYS = 7


def create_session(db: Session, user_id: int) -> str:
    # Invalidate any existing sessions for this user first (single-session policy)
    db.query(models.Session).filter(models.Session.user_id == user_id).delete()
    db.commit()

    session_id = secrets.token_urlsafe(48)   # 48 bytes = 64-char token
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(days=SESSION_LIFETIME_DAYS)
    db_session = models.Session(id=session_id, user_id=user_id, expires_at=expires_at)
    db.add(db_session)
    db.commit()
    return session_id


def cleanup_expired_sessions(db: Session) -> int:
    """Delete all expired sessions. Called at startup and periodically."""
    deleted = (
        db.query(models.Session)
        .filter(models.Session.expires_at < datetime.datetime.utcnow())
        .delete()
    )
    db.commit()
    return deleted


def get_current_user(request: Request, db: Session = Depends(get_db)):
    session_id = request.cookies.get("session_id")
    if not session_id:
        auth_header = request.headers.get("Authorization")
        if auth_header:
            if auth_header.startswith("Bearer "):
                session_id = auth_header[7:].strip()
            else:
                session_id = auth_header.strip()

    if not session_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated"
        )

    db_session = (
        db.query(models.Session)
        .filter(models.Session.id == session_id)
        .first()
    )
    if not db_session or db_session.expires_at < datetime.datetime.utcnow():
        # Clean up stale session if it exists
        if db_session:
            db.delete(db_session)
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid"
        )

    user = db.query(models.User).filter(models.User.id == db_session.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )

    return user
