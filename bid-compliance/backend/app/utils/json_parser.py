import json
import logging
from pydantic import ValidationError
from app.schemas.tender import Extraction
from app.services.errors import AppError
from app.utils.model_format import normalize_model_format

logger = logging.getLogger(__name__)


class ModelValidationError(AppError):
    def __init__(self, issues: list[dict]):
        super().__init__(502, "invalid_model_response", "The model response did not match the requirement schema after validation. Please retry extraction.")
        self.issues = issues


def schema_field_names(schema: dict) -> set[str]:
    names = set(schema.get("properties", {}))
    for definition in schema.get("$defs", {}).values():
        names.update(definition.get("properties", {}))
    return names


def parse_extraction(text: str) -> Extraction:
    cleaned = text.strip()
    if cleaned.startswith("```") and cleaned.endswith("```"):
        cleaned = cleaned.split("\n", 1)[1].rsplit("```", 1)[0].strip()
    try:
        data = json.loads(cleaned)
    except (json.JSONDecodeError, ValueError):
        raise AppError(502, "json_parsing_failure", "The model returned malformed JSON. Try again with chunk fallback enabled.") from None
    try:
        return Extraction.model_validate(normalize_model_format(data))
    except ValidationError as error:
        allowed = schema_field_names(Extraction.model_json_schema())
        # Never retain/log rejected input values, which may contain tender content.
        issues = [{"path": [part if isinstance(part, int) or part in allowed else "<unknown-field>"
                             for part in issue["loc"]], "type": issue["type"]}
                  for issue in error.errors(include_input=False, include_context=False, include_url=False)[:40]]
        logger.warning("Model schema validation failed: %s", json.dumps(issues))
        raise ModelValidationError(issues) from None
