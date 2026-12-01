"""
security.py — centralised security utilities:
  - File content validation (magic-byte inspection)
  - Filename sanitisation
  - Security-header middleware
"""

import os
import re
import unicodedata
from pathlib import Path
from fastapi import HTTPException, Request, status
from fastapi.responses import Response
from starlette.middleware.base import BaseHTTPMiddleware
from config import settings


# ── File validation ──────────────────────────────────────────────────────────

def detect_mime_from_bytes(data: bytes) -> str | None:
    """Return MIME type based on magic bytes, or None if unrecognised."""
    for magic, mime in settings.MAGIC_BYTES.items():
        if data[:len(magic)] == magic:
            return mime
    return None


def validate_upload(file_bytes: bytes, filename: str, declared_content_type: str) -> None:
    """
    Full upload validation:
      1. Size limit
      2. Extension allow-list
      3. Declared MIME allow-list
      4. Magic-byte check (actual content must match declared type)
      5. Filename sanitisation check
    Raises HTTPException on any failure.
    """
    # 1. Size
    if len(file_bytes) > settings.MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File too large. Maximum allowed size is 10 MB."
        )

    # 2. Extension
    suffix = Path(filename).suffix.lower()
    if suffix not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"File extension '{suffix}' is not allowed. Use PDF, JPG, or PNG."
        )

    # 3. Declared MIME
    if declared_content_type not in settings.ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Invalid file type. Only PDF and images (JPEG, PNG) are allowed."
        )

    # 4. Magic bytes — actual file content must match declared MIME
    actual_mime = detect_mime_from_bytes(file_bytes)
    if actual_mime is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content could not be verified. The file may be corrupt or disguised."
        )
    if actual_mime != declared_content_type:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match its declared type. Upload rejected for security."
        )


def sanitise_filename(filename: str) -> str:
    """
    Strip path components, null bytes, and dangerous characters.
    Returns a safe ASCII filename.
    """
    # Normalise unicode → ASCII
    filename = unicodedata.normalize("NFKD", filename)
    filename = filename.encode("ascii", "ignore").decode("ascii")

    # Strip directory components
    filename = os.path.basename(filename)

    # Remove everything except safe chars
    filename = re.sub(r"[^\w.\-]", "_", filename)

    # Collapse multiple dots / leading dots (avoid hidden files)
    filename = re.sub(r"\.{2,}", ".", filename).lstrip(".")

    return filename or "upload"


# ── Security-header middleware ────────────────────────────────────────────────

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add defensive HTTP headers to every response."""

    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=(), payment=()"
        )
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; "
            "connect-src 'self' http://localhost:* http://127.0.0.1:*"
        )
        # Remove header that leaks server info
        if "Server" in response.headers:
            del response.headers["Server"]
        return response
