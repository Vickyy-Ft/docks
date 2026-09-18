import json
import re
from app.schemas.tender import Conflict, Extraction, GROUPS, Requirement, Rule, Source


def normalized(text: str) -> str:
    return " ".join(text.casefold().split())


def offset_pages(result: Extraction, offset: int, count: int) -> Extraction:
    def page(value: int | None) -> int | None:
        if value is None:
            return None
        if value > count:
            result.warnings.append("A model page reference was outside its chunk; reference removed for officer review.")
            return None
        return value + offset
    for group in (*GROUPS, "required_documents"):
        for item in getattr(result, group):
            item.source_page = page(item.source_page)
            for source in item.sources:
                source.source_page = page(source.source_page)
    for conflict in result.conflicts:
        conflict.page_a, conflict.page_b = page(conflict.page_a), page(conflict.page_b)
    return result


def normalize_requirement(item: Requirement) -> None:
    if item.rule and item.rule.logic:
        item.operator = item.value = item.unit = None
        return
    # Narrow, explicit pattern only: never infer thresholds from arbitrary numbers.
    match = re.search(r"(?:at least|not less than)\s+(\d+(?:\.\d+)?)\s*%\s+of\s+(?:the\s+)?estimated\s+tender\s+value", item.description, re.I)
    if match and "turnover" in (item.name + " " + item.description).lower() and not re.search(r"\b(or|and)\b", item.description, re.I):
        item.category = "financial_turnover"
        item.operator, item.value, item.unit = ">=", float(match[1]), "percent_of_estimated_tender_value"
        item.rule = Rule(field="average_annual_turnover", operator=">=", value=item.value, unit=item.unit)


def merge_extractions(results: list[Extraction]) -> Extraction:
    merged = results[0].model_copy(deep=True)
    for group in (*GROUPS, "required_documents", "conflicts", "warnings"):
        setattr(merged, group, [])
    for result in results:
        for field in type(result.tender).model_fields:
            current, incoming = getattr(merged.tender, field), getattr(result.tender, field)
            if current is None:
                setattr(merged.tender, field, incoming)
            elif incoming is not None and incoming != current:
                merged.conflicts.append(Conflict(description=f"Conflicting tender {field}: {current!r} versus {incoming!r}."))
        merged.conflicts.extend(result.conflicts)
        merged.warnings.extend(result.warnings)
    for group in (*GROUPS, "required_documents"):
        seen: dict[str, object] = {}
        for result in results:
            for original in getattr(result, group):
                item = original.model_copy(deep=True)
                if isinstance(item, Requirement):
                    normalize_requirement(item)
                source = Source(clause=item.clause, source_page=item.source_page)
                if source not in item.sources and (source.clause is not None or source.source_page is not None):
                    item.sources.append(source)
                payload = item.model_dump(exclude={"id", "clause", "source_page", "sources", "confidence"})
                key = json.dumps(payload, sort_keys=True)
                if key in seen:
                    existing = seen[key]
                    existing.sources.extend(s for s in item.sources if s not in existing.sources)
                    if isinstance(item, Requirement) and item.confidence is not None:
                        existing.confidence = min(existing.confidence, item.confidence) if existing.confidence is not None else item.confidence
                else:
                    seen[key] = item
        setattr(merged, group, list(seen.values()))
    requirements = [item for group in GROUPS for item in getattr(merged, group)]
    for index, item in enumerate(requirements, 1):
        item.id = f"REQ-{index:03d}"
    # Conservative cross-chunk conflict candidates; never overwrite either clause.
    subjects: dict[str, list] = {}
    for item in [*requirements, *merged.required_documents]:
        subject = normalized(item.name)
        if "integrity pact" in subject:
            subject = "integrity pact"
        for previous in subjects.get(subject, []):
            same_condition = normalized(previous.condition or "") == normalized(item.condition or "")
            opposite = (previous.mandatory is True and getattr(item, "applicability", None) == "not_applicable") or (item.mandatory is True and getattr(previous, "applicability", None) == "not_applicable")
            different = isinstance(previous, Requirement) and isinstance(item, Requirement) and previous.value is not None and item.value is not None and previous.unit == item.unit and (previous.value, previous.operator) != (item.value, item.operator)
            if same_condition and (opposite or different):
                merged.conflicts.append(Conflict(description=f"Potential conflicting {item.name} requirements; verify applicability and clause context.", clause_a=previous.clause, page_a=previous.source_page, clause_b=item.clause, page_b=item.source_page))
        subjects.setdefault(subject, []).append(item)
    merged.conflicts = list({c.model_dump_json(): c for c in merged.conflicts}.values())
    merged.warnings = list(dict.fromkeys(merged.warnings))
    if any(item.source_page is None and not any(s.source_page for s in item.sources) for item in requirements):
        merged.warnings.append("Some requirements lack page references; verify against the original tender.")
    return Extraction.model_validate(merged.model_dump())
