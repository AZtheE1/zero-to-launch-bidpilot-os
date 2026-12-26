# BidPilot OS — Assumptions & Discovery Notes

All quantitative estimates, weights, pricing figures, and workflow baselines below are **explicit assumptions** to be validated with pilot organizations in Dhaka. Zero real customer names or fabricated interviews are used.

## 1. Problem & Success Target Assumptions
- **Proposal Effort Baseline**: 18–30 hours per mid-sized grant/RFP across reading notices, compliance spreadsheets, gathering proof points, drafting, and QA.
- **Triage Baseline vs Target**: RFP-paste to first human-reviewed draft assumed at 8 hours baseline; product target is under 20 minutes (tracked via in-app session triage timer + % of mandatory requirements human-verified).
- **Domain Terminology** (common in donor/corporate/e-tender notices; to validate): Go/No-Go gate, Mandatory (Pass/Fail), Scored criterion, Compliance Matrix, Capability KB, Addendum, Validity Period, Bid Security flag (tracking only, not legal advice), clarification deadline, pre-bid meeting, technical/financial split, eligibility criteria.

## 2. Scoring & Model Cost Assumptions
- **Readiness Formula Weights**: Mandatory coverage `40%`, Evidence/KB match on scored criteria `30%`, Budget ceiling fit `15%`, Deadline runway `15%`. Mandatory `missing` or `non_compliant` hard-caps readiness at `49` and sets `go_no_go = "NO_BID_RISK"`.
- **Estimated Token Cost Rates** (Assumption rates for internal ledger display only; actual billing depends on Gemini plan):
  - Fast/extraction slot: `$0.10 / 1M input`, `$0.40 / 1M output` (estimated).
  - Stronger/drafting slot: `$0.30 / 1M input`, `$2.50 / 1M output` (estimated).
- **RAG-lite Threshold**: `0.15` token-overlap + tag-boost score. Below `0.15`, the engine returns `[]` with `"not in knowledge base"` rather than inventing evidence.

## 3. Business & Pricing Projections (Marked "Projection" / "Assumption" in UI)
- **Pricing Tiers**: Free Starter `$0` (2 RFPs), Team `US$200/mo` (`US$2,400/yr`), Enterprise custom (to validate).
- **Cost to Serve**: `US$30/mo` (`US$360/yr`) -> `85%` gross margin `(200 - 30) / 200`.
- **5-Year Simplified Projection** (year-end paying orgs × `US$2,400`; ignores churn, discounts, and ramp):
  - Y1: 150 orgs = `US$0.36M`
  - Y2: 1,200 orgs = `US$2.88M`
  - Y3: 6,000 orgs = `US$14.40M`
  - Y4: 19,000 orgs = `US$45.60M`
  - Y5: 42,000 orgs = `US$100.80M`
- **Pilot-to-Paid Conversion**: `25%` assumption for weeks 9–16 partner referral planning.

## 4. Storage, Residency & Security Assumptions
- **Storage Mode**: Seeded server memory (resets on container restart). Firestore integration is optional and not enabled without explicit approval.
- **Region & Residency**: Runtime region is set at deploy time and not verified inside the app. Production residency profiles (`bd-dhaka`, `in-mumbai`, `eu-west`, `us-central`) and zero-training terms are documented as **Planned / to verify**.
- **Retention**: 90-day demo retention suggestion; configurable enterprise TTL planned.
- **Demo Session Role Switcher**: Intentionally public for sandbox exploration (zero login wall), with server-side role enforcement (`403`) on restricted routes.

## 5. Discovery Interview Questions (8 Questions — Zero Invented Interviews)
1. How many RFPs, donor grants, or e-tenders does your team review each month, and how many do you decline at Go/No-Go?
2. Which single mandatory clause type most often causes late-stage scramble or disqualification?
3. How do you currently store past project proof points, CVs, ISO/tax documents, and Bangla/English boilerplates?
4. When a buyer issues an addendum 48 hours before deadline, how do you track which drafted sections are stale?
5. What percentage of your tender notices arrive in Bangla, English, or mixed Bangla-English with lakh-grouped budgets?
6. Who has final sign-off authority for compliance compliance matrix approval, financial ceilings, and submission?
7. What data-residency or PII restrictions apply when pasting donor notices or staff CVs into cloud tools?
8. At what monthly price point would a 20-minute triage-to-draft workflow pay for itself in your team?
