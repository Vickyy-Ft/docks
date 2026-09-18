from botocore.exceptions import ClientError, NoCredentialsError, PartialCredentialsError, ReadTimeoutError


class AppError(Exception):
    def __init__(self, status: int, code: str, message: str):
        self.status, self.code, self.message = status, code, message
        super().__init__(message)


def aws_error(error: Exception, service: str) -> AppError:
    if isinstance(error, (NoCredentialsError, PartialCredentialsError)):
        return AppError(503, "aws_authentication", "AWS credentials are unavailable. S3 needs AWS credentials or an IAM role even when Bedrock uses an API key.")
    if isinstance(error, ReadTimeoutError):
        return AppError(504, "inference_timeout", "AWS processing timed out. Retry or enable PDF chunk fallback.")
    if isinstance(error, ClientError):
        code = error.response.get("Error", {}).get("Code", "")
        if code in {"ExpiredToken", "ExpiredTokenException", "InvalidClientTokenId", "UnrecognizedClientException", "InvalidAccessKeyId", "SignatureDoesNotMatch"}:
            return AppError(503, "aws_authentication", "AWS authentication failed. Check credentials and token expiry on the server.")
        if code in {"AccessDenied", "AccessDeniedException"}:
            return AppError(403, "model_access_denied" if service == "Bedrock" else "s3_access_denied", f"{service} access denied. Check server IAM permissions, model access, and S3 document read permissions.")
        if code == "ModelTimeoutException":
            return AppError(504, "inference_timeout", "The model timed out processing this document.")
        if code == "ValidationException":
            message = error.response.get("Error", {}).get("Message", "").casefold()
            if "s3location not found" in message or ("s3" in message and "access denied" in message):
                return AppError(403, "bedrock_s3_access", "Bedrock cannot read the private S3 document. Grant s3:GetObject on the bucket's tenders/* prefix to the IAM identity associated with your Bedrock API key. The S3 uploader and Bedrock API key can use different identities.")
            return AppError(422, "model_input_rejected", "Bedrock rejected the document or model configuration. Check model/region support, document limits, and PDF image formats.")
    return AppError(502, "s3_upload_failure" if service == "S3" else "bedrock_unavailable", f"{service} is unavailable or could not complete the request. Check server configuration and retry.")
