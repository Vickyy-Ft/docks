export interface Rule {
  logic: "AND" | "OR" | null;
  rules: Rule[];
  field: string | null;
  operator: string | null;
  value: number | string | string[] | null;
  unit: string | null;
  count: number | null;
}
export interface Source {
  clause: string | null;
  source_page: number | null;
}
export interface Requirement extends Source {
  id: string;
  category: string;
  name: string;
  description: string;
  mandatory: boolean | null;
  conditional: boolean | null;
  condition: string | null;
  applicability: "applicable" | "not_applicable" | "unknown";
  operator: string | null;
  value: number | string | string[] | null;
  unit: string | null;
  required_documents: string[];
  confidence: number | null;
  rule: Rule | null;
  sources: Source[];
}
export interface RequiredDocument extends Source {
  name: string;
  mandatory: boolean | null;
  condition: string | null;
  sources: Source[];
}
export interface Conflict {
  description: string;
  clause_a: string | null;
  page_a: number | null;
  clause_b: string | null;
  page_b: number | null;
  requires_officer_review: true;
}
export const groups = [
  ["eligibility_requirements", "Eligibility"],
  ["financial_requirements", "Financial"],
  ["technical_requirements", "Technical"],
  ["statutory_requirements", "Statutory"],
  ["evaluation_rules", "Evaluation Rules"],
  ["contract_conditions", "Contract Conditions"],
] as const;
export interface Extraction {
  tender: {
    tender_id: string | null;
    title: string | null;
    organisation: string | null;
    estimated_value: number | null;
    currency: string | null;
  };
  eligibility_requirements: Requirement[];
  financial_requirements: Requirement[];
  technical_requirements: Requirement[];
  statutory_requirements: Requirement[];
  evaluation_rules: Requirement[];
  contract_conditions: Requirement[];
  required_documents: RequiredDocument[];
  conflicts: Conflict[];
  warnings: string[];
}
