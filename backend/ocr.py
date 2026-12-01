import json
import base64
import io
from groq import Groq
from config import settings
from datetime import datetime
from PIL import Image
import fitz  # PyMuPDF

groq_client = Groq(api_key=settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None

TEXT_MODEL = "openai/gpt-oss-120b"
_ocr_engine = None


def _get_ocr_engine():
    """Lazy-load RapidOCR on first image/scanned-PDF upload (angle_cls disabled for speed)."""
    global _ocr_engine
    if _ocr_engine is None:
        from rapidocr_onnxruntime import RapidOCR
        _ocr_engine = RapidOCR(use_angle_cls=False)
    return _ocr_engine


def extract_image_text(image_bytes: bytes) -> str:
    """Run OCR on an image (PNG/JPG) and return detected text."""
    try:
        image = Image.open(io.BytesIO(image_bytes))
        if image.mode != "RGB":
            image = image.convert("RGB")
        # Downscale large images to keep CPU inference fast & memory low on Render free tier
        max_dim = 1000
        if max(image.size) > max_dim:
            image.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        image.save(buf, format="PNG")
        engine = _get_ocr_engine()
        result, _ = engine(buf.getvalue())
        if not result:
            return ""
        return "\n".join(line[1] for line in result if len(line) >= 2 and line[1]).strip()
    except Exception as e:
        print(f"Error running image OCR: {e}")
        raise ValueError(f"Image OCR failed: {e}")


def extract_pdf_text(file_bytes: bytes) -> str:
    """Extract selectable text from up to the first 5 pages of a PDF, falling back to OCR for scanned PDFs."""
    try:
        doc = fitz.open("pdf", file_bytes)
        pages_text = []
        for i in range(min(len(doc), 5)):
            text = doc[i].get_text().strip()
            if text:
                pages_text.append(text)
        joined = "\n\n".join(pages_text).strip()
        if joined:
            return joined

        # Fallback for scanned/image-only PDFs (first 2 pages)
        ocr_pages = []
        for i in range(min(len(doc), 2)):
            pix = doc[i].get_pixmap(matrix=fitz.Matrix(2, 2))
            text = extract_image_text(pix.tobytes("png"))
            if text:
                ocr_pages.append(text)
        return "\n\n".join(ocr_pages).strip()
    except Exception as e:
        print(f"Error extracting PDF text: {e}")
        return ""


def get_image_base64(file_bytes: bytes, filename: str) -> str:
    """Converts the uploaded file (PDF or Image) to a JPEG base64 string."""
    try:
        if filename.lower().endswith('.pdf'):
            doc = fitz.open("pdf", file_bytes)
            if len(doc) == 0:
                return None
            page = doc[0]
            pix = page.get_pixmap(matrix=fitz.Matrix(2, 2))
            img_bytes = pix.tobytes("jpeg")
            return base64.b64encode(img_bytes).decode('utf-8')
        else:
            image = Image.open(io.BytesIO(file_bytes))
            if image.mode != 'RGB':
                image = image.convert('RGB')
            buffered = io.BytesIO()
            image.save(buffered, format="JPEG")
            return base64.b64encode(buffered.getvalue()).decode('utf-8')
    except Exception as e:
        print(f"Error converting to image: {e}")
        return None


def extract_expiry_info_vision(file_bytes: bytes, filename: str):
    doc_type = "Unknown"
    date_str = None

    if not groq_client:
        raise ValueError("GROQ_API_KEY is not configured in the backend .env file. Please add it for AI extraction to work.")

    if filename.lower().endswith(".pdf"):
        extracted_text = extract_pdf_text(file_bytes)
    else:
        extracted_text = extract_image_text(file_bytes)

    if not extracted_text:
        raise ValueError(
            "Could not detect any readable text in this document. Please try a clearer image/PDF or use Manual Entry."
        )

    prompt = f"""Analyze the following document text (and filename) and extract two fields:
1. "document_type": Identify the PRIMARY document name or main heading/title of this document (e.g., "Income Certificate", "Workplace Safety Training Certificate", "Driving License", "Passport", "Health Insurance", "Lease Contract").
   - IMPORTANT: Focus on the main title/purpose of the document at the top. Do NOT mistake supporting/referenced documents mentioned in the body text (e.g. "Ration Card", "रेशन कार्ड", "Aadhaar", "PAN" listed as proof/reference) for the main document type.
   - The document may be in English or a regional language (such as Marathi or Hindi, e.g., "उत्पन्नाचा दाखला" -> "Income Certificate"). Always return the document_type in English.
   - Keep it concise (under 60 characters), or return "Unknown" if it cannot be identified.
2. "expiry_date": Find the Expiry Date (or 'Valid Until', 'Valid Upto', 'Valid Up To', 'Valid Till', 'Expiration Date'). Return it strictly in YYYY-MM-DD format, or null if no expiry date is present.

Return ONLY a valid JSON object with keys "document_type" and "expiry_date".

Filename: {filename}
Document text:
\"\"\"
{extracted_text[:6000]}
\"\"\"
"""

    try:
        chat_completion = groq_client.chat.completions.create(
            messages=[
                {
                    "role": "user",
                    "content": prompt,
                }
            ],
            model=TEXT_MODEL,
            temperature=0,
            response_format={"type": "json_object"},
        )

        result_content = chat_completion.choices[0].message.content
        result = json.loads(result_content)

        doc_type = result.get("document_type", "Unknown") or "Unknown"
        extracted_date = result.get("expiry_date")

        if extracted_date:
            try:
                datetime.strptime(extracted_date, "%Y-%m-%d")
                date_str = extracted_date
            except ValueError:
                date_str = None

    except Exception as e:
        print(f"Groq API error: {e}")
        raise ValueError(f"AI extraction failed: {e}")

    return {
        "document_type": doc_type,
        "expiry_date": date_str,
    }
