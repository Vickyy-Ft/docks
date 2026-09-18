from io import BytesIO
from collections.abc import Iterator
from app.services.errors import AppError


def split_pdf(data: bytes, chunk_pages: int) -> Iterator[tuple[bytes, int, int]]:
    # Only load pypdf when fallback is needed; preserve scanned pages as PDF pages.
    from pypdf import PdfReader, PdfWriter
    try:
        reader = PdfReader(BytesIO(data))
        if reader.is_encrypted or not reader.pages:
            raise ValueError("Encrypted or empty PDF")
        for start in range(0, len(reader.pages), chunk_pages):
            writer = PdfWriter()
            end = min(start + chunk_pages, len(reader.pages))
            for page in reader.pages[start:end]:
                writer.add_page(page)
            output = BytesIO()
            writer.write(output)
            yield output.getvalue(), start, end - start
    except Exception:
        raise AppError(422, "invalid_pdf", "PDF fallback could not read this file. Supply a valid, unencrypted PDF.") from None
