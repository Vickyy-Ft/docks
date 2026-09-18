import json
from unittest.mock import Mock
from app.schemas.tender import Extraction, RequiredDocument, Tender
from app.services.clause_recovery import recover_clauses


def extraction():
    return Extraction(tender=Tender(), eligibility_requirements=[], financial_requirements=[],
                      technical_requirements=[], statutory_requirements=[], evaluation_rules=[],
                      contract_conditions=[], conflicts=[], warnings=[], required_documents=[
                          RequiredDocument(name="GST Registration", mandatory=True, source_page=5)])


def test_recovers_clause_without_changing_requirement():
    result = extraction()
    invoke = Mock(return_value=json.dumps({"matches": [{"target": 0, "clause": "VII",
        "source_page": 5, "supporting_quote": "VII. Certificate of Registration for GST"}]}))
    recover_clauses(result, "s3://private/original.pdf", invoke)
    assert result.required_documents[0].clause == "VII"
    assert result.required_documents[0].source_page == 5
    assert result.required_documents[0].mandatory is True
    assert invoke.call_count == 1


def test_wrong_page_or_unsupported_label_not_accepted():
    for page, quote in [(6, "VII. Certificate of Registration for GST"), (5, "GST registration")]:
        result = extraction()
        invoke = Mock(return_value=json.dumps({"matches": [{"target": 0, "clause": "VII",
            "source_page": page, "supporting_quote": quote}]}))
        recover_clauses(result, "s3://private/original.pdf", invoke)
        assert result.required_documents[0].clause is None
        assert result.warnings


def test_invalid_followup_preserves_extraction_without_retry():
    result = extraction()
    invoke = Mock(return_value="not json")
    recover_clauses(result, "s3://private/original.pdf", invoke)
    assert result.required_documents[0].name == "GST Registration"
    assert result.required_documents[0].clause is None
    assert invoke.call_count == 1
    assert result.warnings


def test_existing_clause_skips_followup():
    result = extraction()
    result.required_documents[0].clause = "VII"
    invoke = Mock()
    recover_clauses(result, "s3://private/original.pdf", invoke)
    invoke.assert_not_called()
