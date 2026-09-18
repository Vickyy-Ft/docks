import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError
from app.config import Settings
from app.services.errors import AppError, aws_error


class S3Service:
    def __init__(self, settings: Settings):
        self.settings = settings
        if not settings.s3_bucket_name:
            raise AppError(503, "configuration_error", "Set S3_BUCKET_NAME in the backend environment before uploading.")
        try:
            self.client = boto3.client("s3", region_name=settings.aws_region, config=Config(retries={"mode": "standard", "total_max_attempts": 3}), **settings.credential_kwargs())
            public = self.client.get_public_access_block(Bucket=settings.s3_bucket_name)["PublicAccessBlockConfiguration"]
            if not all(public.get(k) for k in ("BlockPublicAcls", "IgnorePublicAcls", "BlockPublicPolicy", "RestrictPublicBuckets")):
                raise AppError(503, "unsafe_bucket", "Enable all four S3 bucket Block Public Access settings before uploading.")
        except (BotoCoreError, ClientError) as error:
            raise aws_error(error, "S3") from None

    def upload_tender(self, data: bytes, key: str) -> str:
        try:
            self.client.put_object(Bucket=self.settings.s3_bucket_name, Key=key, Body=data, ContentType="application/pdf", ServerSideEncryption="AES256")
            return f"s3://{self.settings.s3_bucket_name}/{key}"
        except (BotoCoreError, ClientError) as error:
            raise aws_error(error, "S3") from None

    def delete_tender(self, key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.settings.s3_bucket_name, Key=key)
        except (BotoCoreError, ClientError) as error:
            raise aws_error(error, "S3") from None
