import json
from io import BytesIO
from unittest.mock import MagicMock

import pytest
from botocore.exceptions import ClientError, NoCredentialsError, ReadTimeoutError
from fastapi.testclient import TestClient
from pypdf import PdfReader, PdfWriter

from app.config import Settings, get_settings
from app.main import app
from app.schemas.tender import Extraction, Requirement, RequiredDocument, Rule, Tender
from app.services.bedrock_service import BedrockService
from app.services.errors import AppError, aws_error
from app.services.normalization import merge_extractions, offset_pages
from app.services.pdf_service import split_pdf
from app.services.s3_service import S3Service
from app.services.tender_extractor import TenderExtractor
from app.utils.json_parser import parse_extraction


def empty() -> Extraction:
    return Extraction(tender=Tender(), eligibility_requirements=[], financial_requirements=[],
                      technical_requirements=[], statutory_requirements=[], required_documents=[],
                      evaluation_rules=[], contract_conditions=[], conflicts=[], warnings=[])


def requirement(**kwargs) -> Requirement:
    return Requirement(**dict(id="REQ-001", category="integrity_pact", name="Integrity Pact",
                              description="Submission of Integrity Pact is mandatory.",
                              mandatory=True, clause="8A", source_page=2, **kwargs))


def pdf(pages=1) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=612, height=792)
    stream = BytesIO()
    writer.write(stream)
    return stream.getvalue()


@pytest.fixture
def client():
    app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None, max_file_size_mb=1)
    with TestClient(app, raise_server_exceptions=False) as client:
        yield client
    app.dependency_overrides.clear()


def test_health_without_credentials(client):
    assert client.get('/api/health').json() == {'status': 'ok'}


@pytest.mark.parametrize('name,data,mime,status', [
    ('t.txt', b'hello', 'text/plain', 415), ('t.pdf', b'', 'application/pdf', 422),
    ('t.pdf', b'not a pdf', 'application/pdf', 422),
    ('t.pdf', b'%PDF-' + b'0' * 1024 * 1024, 'application/pdf', 413),
], ids=['wrong-type', 'empty', 'invalid-header', 'oversized'])
def test_reject_upload(client, name, data, mime, status):
    assert client.post('/api/tenders/extract', files={'file': (name, data, mime)}).status_code == status


def test_missing_bucket_is_safe_error(client):
    response = client.post('/api/tenders/extract', files={'file': ('t.pdf', pdf(), 'application/pdf')})
    assert response.status_code == 503
    assert response.json()['detail']['code'] == 'configuration_error'


def test_api_returns_validated_extraction(client, monkeypatch):
    extraction = empty()
    extraction.eligibility_requirements = [requirement()]
    monkeypatch.setattr(TenderExtractor, 'extract', lambda self, data: extraction)
    response = client.post('/api/tenders/extract', files={'file': ('../../t.pdf', pdf(), 'application/pdf')})
    assert response.status_code == 200
    assert response.json()['eligibility_requirements'][0]['clause'] == '8A'
    assert 's3://' not in response.text


@pytest.mark.parametrize('origin', ['http://localhost:5173', 'http://127.0.0.1:5173'])
def test_cors_is_restricted(client, origin):
    allowed = client.options('/api/tenders/extract', headers={'Origin': origin, 'Access-Control-Request-Method': 'POST'})
    rejected = client.options('/api/tenders/extract', headers={'Origin': 'https://untrusted.example', 'Access-Control-Request-Method': 'POST'})
    assert allowed.status_code == 200
    assert allowed.headers['access-control-allow-origin'] == origin
    assert 'access-control-allow-origin' not in rejected.headers


def test_parse_rejects_invalid_schema_and_json():
    for raw, code in [('not json', 'json_parsing_failure'), ('{}', 'invalid_model_response')]:
        with pytest.raises(AppError) as error:
            parse_extraction(raw)
        assert error.value.code == code
    assert parse_extraction('```json\n' + empty().model_dump_json() + '\n```') == empty()


def test_split_80_pages_retains_all_pages():
    chunks = list(split_pdf(pdf(80), 20))
    assert [(offset, count) for _, offset, count in chunks] == [(0, 20), (20, 20), (40, 20), (60, 20)]
    assert sum(len(PdfReader(BytesIO(data)).pages) for data, _, _ in chunks) == 80


def test_dedup_retains_sources_and_offsets_conflicts():
    a, b = empty(), empty()
    a.eligibility_requirements = [requirement()]
    b.eligibility_requirements = [requirement()]
    result = merge_extractions([a, offset_pages(b, 20, 20)])
    assert len(result.eligibility_requirements) == 1
    assert [s.source_page for s in result.eligibility_requirements[0].sources] == [2, 22]


def test_integrity_pact_conflict_across_chunks_and_document_list():
    a, b = empty(), empty()
    a.eligibility_requirements = [requirement(applicability='not_applicable')]
    a.eligibility_requirements[0].mandatory = False
    a.eligibility_requirements[0].description = 'Integrity Pact: NOT APPLICABLE'
    b.required_documents = [RequiredDocument(name='Integrity Pact', mandatory=True, source_page=3, clause='9')]
    result = merge_extractions([a, offset_pages(b, 20, 20)])
    assert result.conflicts[0].requires_officer_review
    assert result.conflicts[0].page_a == 2 and result.conflicts[0].page_b == 23
    assert len(result.eligibility_requirements) == len(result.required_documents) == 1


def test_turnover_and_compound_rule():
    result = empty()
    turnover = requirement()
    turnover.name = 'Average annual turnover'
    turnover.description = 'Average annual turnover shall be at least 30% of estimated tender value.'
    compound = requirement(rule=Rule(logic='OR', rules=[Rule(field='similar_work_value', operator='>=', value=value, count=count, unit='percent_of_estimated_tender_value') for count, value in [(1, 80), (2, 50), (3, 40)]]))
    result.financial_requirements = [turnover, compound]
    merged = merge_extractions([result])
    assert merged.financial_requirements[0].value == 30
    assert merged.financial_requirements[0].operator == '>='
    assert merged.financial_requirements[1].value is None
    assert [r.count for r in merged.financial_requirements[1].rule.rules] == [1, 2, 3]


def test_one_repair_attempt_with_original_s3_document():
    service = BedrockService.__new__(BedrockService)
    service.converse = MagicMock(side_effect=['broken', empty().model_dump_json()])
    assert service.extract('s3://private/document.pdf') == empty()
    assert service.converse.call_count == 2
    assert service.converse.call_args.args[0][0]['content'][0]['document']['source'] == {'s3Location': {'uri': 's3://private/document.pdf'}}
    service.converse = MagicMock(return_value='broken')
    with pytest.raises(AppError):
        service.extract('s3://private/document.pdf')
    assert service.converse.call_count == 2


def test_converse_payload_and_truncation():
    service = BedrockService.__new__(BedrockService)
    service.settings = Settings(_env_file=None, bedrock_model_id='configured-model')
    service.client = MagicMock()
    service.client.converse.return_value = {'stopReason': 'max_tokens'}
    with pytest.raises(AppError) as error:
        service.converse([])
    assert error.value.code == 'truncated_response'
    assert service.client.converse.call_args.kwargs['modelId'] == 'configured-model'


def test_fallback_then_cleanup(monkeypatch):
    s3, bedrock = MagicMock(), MagicMock()
    s3.upload_tender.side_effect = lambda data, key: 's3://private/' + key
    item = empty()
    item.eligibility_requirements = [requirement()]
    bedrock.extract.side_effect = [AppError(502, 'truncated_response', 'truncated'), item.model_copy(deep=True), item.model_copy(deep=True)]
    monkeypatch.setattr('app.services.tender_extractor.S3Service', lambda settings: s3)
    monkeypatch.setattr('app.services.tender_extractor.BedrockService', lambda settings: bedrock)
    result = TenderExtractor(Settings(_env_file=None, delete_upload_after_processing=True)).extract(pdf(40))
    assert bedrock.extract.call_count == 3
    assert s3.upload_tender.call_args_list[0].args[1].endswith('/original.pdf')
    assert s3.delete_tender.call_count == 3
    assert [s.source_page for s in result.eligibility_requirements[0].sources] == [2, 22]


def test_access_denied_does_not_trigger_fallback_and_cleans_up(monkeypatch):
    s3, bedrock = MagicMock(), MagicMock()
    bedrock.extract.side_effect = AppError(403, 'model_access_denied', 'denied')
    monkeypatch.setattr('app.services.tender_extractor.S3Service', lambda settings: s3)
    monkeypatch.setattr('app.services.tender_extractor.BedrockService', lambda settings: bedrock)
    with pytest.raises(AppError):
        TenderExtractor(Settings(_env_file=None, delete_upload_after_processing=True)).extract(pdf())
    assert bedrock.extract.call_count == 1
    assert s3.delete_tender.call_count == 1


def test_s3_checks_private_bucket_and_uses_encryption(monkeypatch):
    client = MagicMock()
    client.get_public_access_block.return_value = {'PublicAccessBlockConfiguration': dict.fromkeys(['BlockPublicAcls', 'IgnorePublicAcls', 'BlockPublicPolicy', 'RestrictPublicBuckets'], True)}
    monkeypatch.setattr('app.services.s3_service.boto3.client', lambda *args, **kwargs: client)
    service = S3Service(Settings(_env_file=None, s3_bucket_name='private'))
    service.upload_tender(b'pdf', 'tenders/id/original.pdf')
    assert client.put_object.call_args.kwargs['ServerSideEncryption'] == 'AES256'
    assert 'ACL' not in client.put_object.call_args.kwargs
    client.get_public_access_block.return_value['PublicAccessBlockConfiguration']['BlockPublicPolicy'] = False
    with pytest.raises(AppError) as error:
        S3Service(Settings(_env_file=None, s3_bucket_name='private'))
    assert error.value.code == 'unsafe_bucket'


@pytest.mark.parametrize('error,expected', [
    (NoCredentialsError(), 'aws_authentication'),
    (ReadTimeoutError(endpoint_url='https://example.com'), 'inference_timeout'),
    (ClientError({'Error': {'Code': 'AccessDeniedException', 'Message': 'sensitive detail'}}, 'Converse'), 'model_access_denied'),
])
def test_aws_errors_are_sanitized(error, expected):
    mapped = aws_error(error, 'Bedrock')
    assert mapped.code == expected
    assert 'sensitive detail' not in mapped.message
