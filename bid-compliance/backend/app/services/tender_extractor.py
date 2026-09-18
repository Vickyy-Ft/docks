import logging
from uuid import uuid4
from app.config import Settings
from app.schemas.tender import Extraction, GROUPS
from app.services.bedrock_service import BedrockService
from app.services.errors import AppError
from app.services.normalization import merge_extractions, offset_pages
from app.services.pdf_service import split_pdf
from app.services.s3_service import S3Service

logger = logging.getLogger(__name__)
FALLBACK_CODES = {"inference_timeout", "truncated_response", "model_input_rejected", "json_parsing_failure", "invalid_model_response", "poor_extraction"}


class TenderExtractor:
    def __init__(self, settings: Settings):
        self.settings = settings

    def extract(self, data: bytes) -> Extraction:
        s3 = S3Service(self.settings)
        bedrock = BedrockService(self.settings)
        prefix = f"tenders/{uuid4()}"
        keys: list[str] = []
        result: Extraction | None = None

        def upload(content: bytes, name: str) -> str:
            key = f"{prefix}/{name}.pdf"
            keys.append(key)  # Also clean up ambiguous upload outcomes.
            return s3.upload_tender(content, key)

        try:
            uri = upload(data, "original")
            logger.info("PDF uploaded to S3")
            try:
                result = bedrock.extract(uri)
                if not any(getattr(result, group) for group in (*GROUPS, "required_documents")):
                    raise AppError(502, "poor_extraction", "The model found no requirements. Check PDF readability or enable chunk fallback.")
                if self.settings.fallback_on_warnings and result.warnings:
                    raise AppError(502, "poor_extraction", "The model reported extraction quality warnings; trying PDF chunks.")
            except AppError as error:
                if not self.settings.enable_chunk_fallback or error.code not in FALLBACK_CODES:
                    raise
                logger.info("Starting PDF chunk fallback (%s)", error.code)
                chunks = []
                for content, offset, count in split_pdf(data, self.settings.chunk_pages):
                    chunk = bedrock.extract(upload(content, f"chunk-{offset + 1}"), page_count=count)
                    chunks.append(offset_pages(chunk, offset, count))
                result = merge_extractions(chunks)
                if not any(getattr(result, group) for group in (*GROUPS, "required_documents")):
                    raise AppError(502, "poor_extraction", "No requirements could be extracted. Check that the PDF is readable.")
                result.warnings.append("Extracted using PDF chunks. Cross-chunk semantic conflicts and completeness require officer review.")
            result = merge_extractions([result])
            return result
        finally:
            if self.settings.delete_upload_after_processing:
                for key in keys:
                    try:
                        s3.delete_tender(key)
                    except AppError:
                        logger.warning("Upload cleanup failed; use the S3 lifecycle policy to remove retained objects")
                        if result is not None:
                            result.warnings.append("An uploaded object could not be deleted; server administrator cleanup is required.")
