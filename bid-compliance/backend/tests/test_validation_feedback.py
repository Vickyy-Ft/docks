import json
from unittest.mock import MagicMock
import pytest
from app.services.bedrock_service import BedrockService
from app.utils.json_parser import ModelValidationError, parse_extraction
from test_extraction import empty, requirement


def test_validation_feedback_excludes_sensitive_values(caplog):
    payload = empty().model_dump()
    payload['financial_requirements'] = ['SENSITIVE DOCUMENT TEXT']
    payload['SENSITIVE UNKNOWN KEY'] = 'SENSITIVE VALUE'
    with pytest.raises(ModelValidationError) as error:
        parse_extraction(json.dumps(payload))
    assert error.value.issues[0]['path'] == ['financial_requirements', 0]
    assert 'SENSITIVE' not in json.dumps(error.value.issues)
    assert 'SENSITIVE' not in caplog.text


def test_repair_receives_exact_failed_field_and_keeps_document():
    result = empty()
    result.financial_requirements = [requirement()]
    broken = result.model_dump()
    broken['financial_requirements'][0]['confidence'] = 95
    service = BedrockService.__new__(BedrockService)
    service.converse = MagicMock(side_effect=[json.dumps(broken), result.model_dump_json()])
    assert service.extract('s3://private/original.pdf') == result
    messages = service.converse.call_args.args[0]
    assert 'confidence' in messages[-1]['content'][0]['text']
    assert 'less_than_equal' in messages[-1]['content'][0]['text']
    assert messages[0]['content'][0]['document']['source']['s3Location']['uri'] == 's3://private/original.pdf'
    assert service.converse.call_count == 2
