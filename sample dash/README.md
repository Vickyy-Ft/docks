# BidLens — tutor approval prototype

A separate React + TypeScript + Vite dashboard for problem statement 26100, **AI-Powered Integrated Bid Compliance Verification Platform for GeM Procurement**. It uses synthetic data and does not call AWS or government portals. The existing `bid-compliance` application is unchanged.

## Run

```powershell
cd "E:\AWS\docs\sample dash"
npm install
npm run dev
```

Open http://127.0.0.1:5174. Build with `npm run build`. Google Fonts are optional; the interface falls back to local sans-serif fonts.

## What to demonstrate

1. **Overview:** six bidders, verification coverage and evidence exceptions. Coverage is completed checks divided by all checks; it is not an eligibility score. Completed includes an established failure/mismatch as well as a pass.
2. **AI review brief:** a conflicting Integrity Pact requirement holds every bidder for officer review. Open the conflict to inspect its sample source references.
3. **Bidder matrix:** search and filter vendors; open a bidder for its evidence chain. Turnover failure remains visible despite other satisfied requirements.
4. **Officer review:** record an observation in the detail drawer. This adds an audit event without qualifying/disqualifying anyone or silently resolving a conflict.
5. **Demo checks:** resolves two pending fixture checks. Explicitly simulated; no portal is contacted.
6. **Verification sources:** shows planned connectors as unconnected rather than claiming integrations exist.
7. **Export review:** downloads JSON with a synthetic-data disclaimer, bidder checks, requirements and this session's audit events.

Navigation, filters, search, drawers, review notes, simulated checking and report export work. State is intentionally session-only and resets on refresh. There is no backend, login, document upload or durable audit store in this sample.

## Problem → solution analysis

The procurement officer must interpret a tender, collect bidder evidence, reconcile identifiers and financial claims, consult external sources, then justify a final decision. The main problems are dispersed evidence, unclear applicability, contradictory clauses, incomplete verification and poor traceability.

The proposed solution links **tender clause → approved rule → bidder evidence → source check → officer observation**. AI extracts and explains; deterministic rules compare values and compound experience thresholds. Government-source checks require authorized access and must distinguish unavailable verification from a failed requirement. The officer owns final qualification.

The current working project already extracts requirements from a PDF through FastAPI, private S3 and Nova, with structured validation and source/conflict handling. This prototype illustrates the next workflow: approve extracted rules, add bidder evidence, run authorized source checks, compare bidders and retain an audit history. It does not imply those future integrations are implemented.

The sample threshold amounts, organisations, clause references and vendors are illustrative; they do not reproduce the user's tender. CPCL is used as problem-statement context, not to imply endorsement. No official government logos are used.

## Design rationale

The supplied reference informed the information categories, not the visual layout. BidLens uses a dark teal navigation rail, a quiet ivory workspace, sage evidence panels and restrained exception colours. The dominant action is resolving an evidence/rule issue rather than automatically rejecting a bidder. Final decisions and uncertain evidence remain distinct.

## Tutor approval questions

- Does the evidence-first review flow address the stated procurement problem?
- Are review status, verification coverage and actual non-compliance sufficiently distinct?
- Should the next implemented milestone be officer-approved rules plus one bidder's document comparison?

Production work would need persistence, access control, authorized connectors, calibrated evaluation, document evidence viewers, audit integrity and an explicit scoring methodology. This dashboard is a concept demonstration for those decisions.
