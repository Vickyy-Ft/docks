from botocore.exceptions import ClientError
from app.services.errors import aws_error
from app.services.tender_extractor import FALLBACK_CODES


def test_bedrock_missing_s3_location_is_actionable_and_not_chunked():
    error = ClientError({"Error": {
        "Code": "ValidationException",
        "Message": "The model returned the following errors: Provided S3Location not found",
    }}, "Converse")
    mapped = aws_error(error, "Bedrock")
    assert mapped.status == 403
    assert mapped.code == "bedrock_s3_access"
    assert "Bedrock API key" in mapped.message
    assert mapped.code not in FALLBACK_CODES
