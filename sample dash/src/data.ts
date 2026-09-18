export type CheckStatus =
  "pass" | "fail" | "missing" | "mismatch" | "review" | "pending";
export type Section =
  | "Overview"
  | "Bidder review"
  | "Tender rulebook"
  | "Verification sources"
  | "Audit trail";
export interface Requirement {
  id: string;
  title: string;
  category: string;
  clause: string;
  page: number;
  rule: string;
  evidence: string;
}
export const requirements: Requirement[] = [
  {
    id: "R01",
    title: "Legal identity & PAN",
    category: "Statutory",
    clause: "4.1",
    page: 6,
    rule: "Legal name must agree across the bid declaration and PAN evidence.",
    evidence: "PAN certificate + signed bid declaration",
  },
  {
    id: "R02",
    title: "Active GST registration",
    category: "Statutory",
    clause: "4.2",
    page: 6,
    rule: "Registration must be active on the bid evaluation date. Identity must match the bidder.",
    evidence: "GST certificate + registration status record",
  },
  {
    id: "R03",
    title: "Average annual turnover",
    category: "Financial",
    clause: "5.1",
    page: 9,
    rule: "Average annual turnover over the three specified financial years must be at least ₹3 crore.",
    evidence: "Audited financial statements for 3 years",
  },
  {
    id: "R04",
    title: "Similar work experience",
    category: "Eligibility",
    clause: "5.3",
    page: 10,
    rule: "One completed similar work ≥ ₹8 crore OR two ≥ ₹5 crore each OR three ≥ ₹4 crore each.",
    evidence: "Work orders + completion certificates",
  },
  {
    id: "R05",
    title: "OEM authorization",
    category: "Technical",
    clause: "7.2",
    page: 16,
    rule: "A valid manufacturer authorization is required where the bidder is not the OEM.",
    evidence: "Tender-specific OEM authorization",
  },
  {
    id: "R06",
    title: "Integrity Pact",
    category: "Contract",
    clause: "3.8 / 12.4",
    page: 5,
    rule: "Clause 3.8 says not applicable; clause 12.4 requires submission. Officer must resolve applicability.",
    evidence: "Signed Integrity Pact, if applicable after review",
  },
];
export interface Bidder {
  id: string;
  name: string;
  initials: string;
  location: string;
  submitted: string;
  checks: CheckStatus[];
  turnover: string;
  note: string;
}
export const initialBidders: Bidder[] = [
  {
    id: "B-001",
    name: "Aster Engineering",
    initials: "AE",
    location: "Chennai, Tamil Nadu",
    submitted: "14 Sep · 10:42",
    checks: ["pass", "pass", "pass", "pass", "pass", "review"],
    turnover: "₹4.62 Cr",
    note: "Evidence meets the five resolved requirements. Integrity Pact applicability needs officer review.",
  },
  {
    id: "B-002",
    name: "Meridian Industrial",
    initials: "MI",
    location: "Coimbatore, Tamil Nadu",
    submitted: "14 Sep · 11:18",
    checks: ["pass", "pass", "pass", "missing", "pass", "review"],
    turnover: "₹3.84 Cr",
    note: "Work order is present, but its completion certificate is missing. Do not treat the contract value as completed experience.",
  },
  {
    id: "B-003",
    name: "Kaveri Process Systems",
    initials: "KP",
    location: "Bengaluru, Karnataka",
    submitted: "14 Sep · 12:05",
    checks: ["mismatch", "pass", "pass", "pass", "pending", "review"],
    turnover: "₹5.10 Cr",
    note: "Legal name differs between PAN evidence and the bid declaration. OEM confirmation is pending.",
  },
  {
    id: "B-004",
    name: "Northstar Controls",
    initials: "NC",
    location: "Pune, Maharashtra",
    submitted: "14 Sep · 14:26",
    checks: ["pass", "pass", "fail", "pass", "pass", "review"],
    turnover: "₹2.48 Cr",
    note: "Supported average turnover is ₹0.52 crore below the sample tender threshold. A mandatory failure cannot be offset by other passes.",
  },
  {
    id: "B-005",
    name: "Vertex Infrastructure",
    initials: "VI",
    location: "Hyderabad, Telangana",
    submitted: "14 Sep · 15:11",
    checks: ["pass", "pending", "pass", "pass", "missing", "review"],
    turnover: "₹3.26 Cr",
    note: "GST status check is pending and OEM authorization is missing. A pending source is not evidence of non-compliance.",
  },
  {
    id: "B-006",
    name: "Delta Mechanical Works",
    initials: "DM",
    location: "Chennai, Tamil Nadu",
    submitted: "14 Sep · 16:04",
    checks: ["pass", "pass", "pass", "pass", "pass", "review"],
    turnover: "₹6.18 Cr",
    note: "Evidence meets the five resolved requirements. Await officer interpretation of the conflicting Integrity Pact clauses.",
  },
];
export const statusLabels: Record<CheckStatus, string> = {
  pass: "Satisfied",
  fail: "Not met",
  missing: "Missing",
  mismatch: "Mismatch",
  review: "Review",
  pending: "Pending",
};
export function outcome(b: Bidder) {
  return b.checks.includes("fail")
    ? "Requirement not met"
    : b.checks.includes("mismatch")
      ? "Identity review"
      : b.checks.includes("missing")
        ? "Evidence needed"
        : "Officer review";
}
export const initialAudit = [
  {
    time: "10:42",
    title: "Tender conflict identified",
    detail: "Integrity Pact · Clause 3.8 and 12.4 · Officer review required",
    kind: "review",
  },
  {
    time: "10:38",
    title: "Evidence comparison completed",
    detail: "6 sample bidders compared against 6 tender requirements",
    kind: "check",
  },
  {
    time: "10:31",
    title: "Tender rulebook extracted",
    detail: "6 illustrative rules · Source page references attached",
    kind: "file",
  },
];
