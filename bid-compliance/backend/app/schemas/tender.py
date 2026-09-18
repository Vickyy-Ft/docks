from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Rule(StrictModel):
    logic: Literal["AND", "OR"] | None = None
    rules: list["Rule"] = Field(default_factory=list)
    field: str | None = None
    operator: Literal[">=", "<=", "=", ">", "<", "!=", "in", "exists"] | None = None
    value: float | str | list[str] | None = None
    unit: str | None = None
    count: int | None = Field(None, ge=1)

    @model_validator(mode="after")
    def compound_shape(self):
        if self.logic and (not self.rules or any(x is not None for x in (self.field, self.operator, self.value, self.unit, self.count))):
            raise ValueError("Compound rules need children and no atomic fields")
        if self.rules and not self.logic:
            raise ValueError("Child rules require AND or OR")
        return self


class Source(StrictModel):
    clause: str | None = None
    source_page: int | None = Field(None, ge=1)


class Requirement(Source):
    id: str
    category: str
    name: str
    description: str
    mandatory: bool | None = None
    conditional: bool | None = None
    condition: str | None = None
    applicability: Literal["applicable", "not_applicable", "unknown"] = "unknown"
    operator: str | None = None
    value: float | str | list[str] | None = None
    unit: str | None = None
    required_documents: list[str] = Field(default_factory=list)
    confidence: float | None = Field(None, ge=0, le=1)
    rule: Rule | None = None
    sources: list[Source] = Field(default_factory=list)


class RequiredDocument(Source):
    name: str
    mandatory: bool | None = None
    condition: str | None = None
    sources: list[Source] = Field(default_factory=list)


class Conflict(StrictModel):
    description: str
    clause_a: str | None = None
    page_a: int | None = Field(None, ge=1)
    clause_b: str | None = None
    page_b: int | None = Field(None, ge=1)
    requires_officer_review: Literal[True] = True


class Tender(StrictModel):
    tender_id: str | None = None
    title: str | None = None
    organisation: str | None = None
    estimated_value: float | None = None
    currency: str | None = None


GROUPS = ("eligibility_requirements", "financial_requirements", "technical_requirements", "statutory_requirements", "evaluation_rules", "contract_conditions")


class Extraction(StrictModel):
    tender: Tender
    eligibility_requirements: list[Requirement]
    financial_requirements: list[Requirement]
    technical_requirements: list[Requirement]
    statutory_requirements: list[Requirement]
    required_documents: list[RequiredDocument]
    evaluation_rules: list[Requirement]
    contract_conditions: list[Requirement]
    conflicts: list[Conflict]
    warnings: list[str]
