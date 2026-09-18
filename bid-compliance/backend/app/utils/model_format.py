from app.schemas.tender import GROUPS


def normalize_model_format(data: object) -> object:
    """Correct limited representation errors, never infer compliance or thresholds."""
    if not isinstance(data, dict) or not isinstance(data.get("warnings"), list):
        return data
    warnings = data["warnings"]
    if type(data.get("requires_officer_review")) is bool:
        flag = data.pop("requires_officer_review")
        warnings.append(f"Model supplied a document-level requires_officer_review={str(flag).lower()} flag; retained here for officer review. Individual conflicts remain unchanged.")
    for group in GROUPS:
        items = data.get(group)
        if not isinstance(items, list):
            continue
        for index, item in enumerate(items):
            if not isinstance(item, dict):
                continue
            applicability = item.get("applicability", "unknown")
            if applicability is None or (isinstance(applicability, str) and applicability not in {"applicable", "not_applicable", "unknown"}):
                item["applicability"] = "unknown"
                warnings.append(f"{group}[{index}]: unrecognized applicability {applicability!r}; kept as unknown for officer review.")
            evidence = item.get("required_documents")
            if "required_documents" in item and evidence is None:
                item["required_documents"] = []
                warnings.append(f"{group}[{index}]: model returned null evidence; no document names were inferred.")
            elif isinstance(evidence, str):
                item["required_documents"] = [evidence] if evidence.strip() else []
            conditional = item.get("conditional")
            if isinstance(conditional, str) and conditional.strip().lower() not in {"true", "false", "yes", "no", "1", "0", "on", "off", "y", "n", "t", "f"}:
                # Preserve ambiguous model wording, without interpreting it as true/false.
                if item.get("condition") is None:
                    item["condition"] = conditional
                else:
                    warnings.append(f"{group}[{index}]: additional conditional wording: {conditional}")
                item["conditional"] = None
                warnings.append(f"{group}[{index}]: conditional status was not a boolean; original wording retained for review.")
    return data
