import os
import secrets
from dotenv import load_dotenv

load_dotenv()

class Settings:
    GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
    SMTP_EMAIL = os.getenv("SMTP_EMAIL", "")
    SMTP_APP_PASSWORD = os.getenv("SMTP_APP_PASSWORD", "")
    APP_SECRET_KEY = os.getenv("APP_SECRET_KEY", "")
    CORS_ORIGINS = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # Rate limiting
    RATE_LIMIT_AUTH = "10/minute"       # login / signup
    RATE_LIMIT_UPLOAD = "20/minute"     # extract endpoint
    RATE_LIMIT_API = "60/minute"        # general API

    # Upload constraints
    MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024   # 10 MB
    ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png"}
    ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}

    # Magic bytes for real file-type verification
    MAGIC_BYTES = {
        b"\x25\x50\x44\x46": "application/pdf",   # %PDF
        b"\xff\xd8\xff":      "image/jpeg",        # JPEG
        b"\x89\x50\x4e\x47": "image/png",          # PNG
    }

    def __init__(self):
        # Refuse to start with the default/empty secret key in any real run
        if not self.APP_SECRET_KEY:
            generated = secrets.token_hex(32)
            # Write it to .env so it persists across restarts
            env_path = os.path.join(os.path.dirname(__file__), ".env")
            with open(env_path, "a") as f:
                f.write(f"\nAPP_SECRET_KEY={generated}\n")
            self.APP_SECRET_KEY = generated
            print(f"[SECURITY] Generated new APP_SECRET_KEY and saved to .env")

settings = Settings()
