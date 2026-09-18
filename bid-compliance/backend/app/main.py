import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.config import get_settings
from app.routes.tender import router
from app.services.errors import AppError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
app = FastAPI(title="Tender Requirement Extraction", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins,
                   allow_credentials=False, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


@app.exception_handler(AppError)
async def application_error(request: Request, error: AppError):
    logging.getLogger(__name__).warning("Request failed (%s)", error.code)
    return JSONResponse(status_code=error.status, content={"detail": {"code": error.code, "message": error.message}})


@app.exception_handler(Exception)
async def unexpected_error(request: Request, error: Exception):
    # Do not log exception bodies: AWS/model errors may contain document data.
    logging.getLogger(__name__).error("Unexpected processing error (%s)", type(error).__name__)
    return JSONResponse(status_code=500, content={"detail": {"code": "internal_error", "message": "Processing failed unexpectedly. Check server configuration and retry."}})


app.include_router(router)
