import json
import pytest
from test_extraction import empty, requirement
from app.utils.json_parser import parse_extraction, ModelValidationError


def test_review_flag_does_not_discard_extraction():
    payload = empty().model_dump()
    payload['requires_officer_review'] = True
    payload['eligibility_requirements'] = [requirement().model_dump()]
    result = parse_extraction(json.dumps(payload))
    assert len(result.eligibility_requirements) == 1
    assert 'requires_officer_review=true' in result.warnings[0]


@pytest.mark.parametrize('evidence,expected', [(None, []), ('Completion certificate', ['Completion certificate'])])
def test_evidence_format_preserves_names(evidence, expected):
    payload = empty().model_dump()
    item = requirement().model_dump()
    item['required_documents'] = evidence
    item['conditional'] = 'Only for joint ventures'
    payload['eligibility_requirements'] = [item]
    result = parse_extraction(json.dumps(payload))
    item = result.eligibility_requirements[0]
    assert item.required_documents == expected
    assert item.conditional is None
    assert item.condition == 'Only for joint ventures'
    assert result.warnings


def test_unknown_fields_and_incomplete_output_still_rejected():
    for payload in [{}, dict(empty().model_dump(), invented_field='anything')]:
        with pytest.raises(ModelValidationError):
            parse_extraction(json.dumps(payload))


def test_ambiguous_applicability_is_unknown_not_exempt():
    payload = empty().model_dump()
    item = requirement().model_dump()
    item['applicability'] = 'conditional on bidder category'
    payload['eligibility_requirements'] = [item]
    result = parse_extraction(json.dumps(payload))
    assert result.eligibility_requirements[0].applicability == 'unknown'
    assert 'conditional on bidder category' in result.warnings[0]
