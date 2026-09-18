import logging
import re
from fastapi import APIRouter, Depends, File, UploadFile
from starlette.concurrency import run_in_threadpool
from app.config import Settings, get_settings
from app.schemas.tender import Extraction
from app.services.errors import AppError
from app.services.tender_extractor import TenderExtractor

router = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/tenders/extract", response_model=Extraction)
async def extract_tender(file: UploadFile = File(...), settings: Settings = Depends(get_settings)) -> Extraction:
    try:
        filename = re.sub(r"[^A-Za-z0-9._-]", "_", (file.filename or "").replace("\\", "/").split("/")[-1])[:180]
        if not filename.lower().endswith(".pdf") or file.content_type not in {"application/pdf", "application/octet-stream"}:
            raise AppError(415, "invalid_file", "Upload a PDF file with a .pdf extension.")
        data = await file.read(settings.max_file_size_mb * 1024 * 1024 + 1)
        if not data:
            raise AppError(422, "empty_file", "The uploaded PDF is empty.")
        if len(data) > settings.max_file_size_mb * 1024 * 1024:
            raise AppError(413, "file_too_large", f"PDF exceeds the {settings.max_file_size_mb} MB upload limit.")
        if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-4096:]:
            raise AppError(422, "invalid_pdf", "This file does not appear to be a complete PDF.")
        logger.info("PDF received (%d bytes)", len(data))
        return await run_in_threadpool(TenderExtractor(settings).extract, data)
    finally:
        await file.close()
