import os
from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=Path(__file__).resolve().parents[1] / ".env", extra="ignore")
    aws_region: str = "ap-south-1"
    s3_bucket_name: str = ""
    bedrock_model_id: str = "global.amazon.nova-2-lite-v1:0"
    aws_bearer_token_bedrock: SecretStr = SecretStr("")
    aws_access_key_id: SecretStr = SecretStr("")
    aws_secret_access_key: SecretStr = SecretStr("")
    aws_session_token: SecretStr = SecretStr("")
    max_file_size_mb: int = Field(100, ge=1, le=2000)
    bedrock_read_timeout: int = Field(600, ge=60)
    bedrock_max_tokens: int = Field(30000, ge=1024)
    enable_chunk_fallback: bool = True
    fallback_on_warnings: bool = False
    chunk_pages: int = Field(20, ge=15, le=20)
    delete_upload_after_processing: bool = False
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    def credential_kwargs(self) -> dict[str, str]:
        key = self.aws_access_key_id.get_secret_value()
        secret = self.aws_secret_access_key.get_secret_value()
        if bool(key) != bool(secret):
            from app.services.errors import AppError
            raise AppError(503, "configuration_error", "Set both AWS access and secret keys, or use an IAM role/profile.")
        result = {"aws_access_key_id": key, "aws_secret_access_key": secret} if key else {}
        if key and self.aws_session_token.get_secret_value():
            result["aws_session_token"] = self.aws_session_token.get_secret_value()
        return result


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    token = settings.aws_bearer_token_bedrock.get_secret_value()
    if token:
        os.environ["AWS_BEARER_TOKEN_BEDROCK"] = token
    return settings
