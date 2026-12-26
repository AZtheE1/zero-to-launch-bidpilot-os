# BidPilot OS — Build & Delivery Plan

## Goal
Build, test, verify, and publish **BidPilot OS**, an AI Grant & RFP Response Automation Platform tailored to 10–50 person IT agencies, consultancies, and NGOs in Dhaka, Bangladesh answering English and mixed Bangla-English RFPs, donor grants, and e-tenders.

## Build Order (Tier 1 -> Tier 3)
1. **Plan & Docs**: `/docs/PLAN.md`, `/docs/ASSUMPTIONS.md`, metadata, fonts, environment contract.
2. **Deterministic Core & Seeded Store**:
   - Integer minor-unit money math (USD cents / BDT paisa) with single shared formatter.
   - UTC storage with `Asia/Dhaka` display, `days_remaining`, `URGENT` / `EXPIRED` flags.
   - Bengali digit (`\u09E6-\u09EF`) & lakh comma normalization (`5,00,000 -> 500000`).
   - Readiness formula `round(40*M + 30*E + 15*B + 15*T)` and Go/No-Go gate (mandatory missing/non_compliant caps score at 49 -> `NO_BID_RISK`).
   - RAG-lite token-overlap + tag-boost scorer over `knowledge_entries` (top 3, threshold `0.15`).
   - Seeded in-memory relational store: 1 org, 6 opportunities (relative to `Date.now()`), 24 requirements, 10 KB entries, 6 drafts, 8 budget items, 6 comments, 2 addenda, 3 confirmed team memory notes.
3. **Express Server, Security & AI Gateway**:
   - `app.set("trust proxy", 1)` + auto-issued `HttpOnly`, `SameSite=Lax` demo session cookie (default `reviewer`; `Secure` only when `req.secure`).
   - One-click role switching via `/demo-user` (`reviewer`), `/demo-admin` (`admin`), and `POST /api/session/role`.
   - Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`), 64kb JSON cap, server-side role enforcement (403), optimistic concurrency (`version` -> 409).
   - `server/config/models.ts` + `server/modelGateway.ts` calling Gemini via `@google/genai` `ai.interactions.create` exclusively server-side (`store: false`), with PII redaction, 10s timeout, 1 retry cascade to small slot, circuit breaker, 20 calls/session/hr rate limit, admin kill switch, token/cost ledger, and deterministic fallback.
   - `server/orchestrator.ts` executing `Sanitize > IntakeAgent > MatchAgent > RiskAgent > DraftAgent > ComplianceVerifier`.
   - Automatic `/audit` self-test runner executing inside `app.listen()` against `http://127.0.0.1:${PORT}` using isolated cookie jars so `/features` badges populate immediately.
4. **Enterprise Design System & Shared UI Primitives**:
   - Neutral canvas `#F8FAFC`, panel `#FFFFFF`, tint `#F1F5F9`, borders `#E2E8F0`/`#CBD5E1`, brand teal `#0F766E`, Plus Jakarta Sans + Hind Siliguri + JetBrains Mono, tabular numerals.
   - CSS motion (`src/styles/motion.css`) respecting `prefers-reduced-motion`.
   - Bilingual UI strings (`src/i18n.ts` EN | বাংলা).
   - Primitives: `AppShell`, `Breadcrumbs`, `CommandPalette`, `Drawer`, `Modal`, `ConfirmDialog`, `Popover`, `ToastStack`, `Skeleton`, `StatusBadge`, `EmptyState`, `MoneyText`.
5. **All 19 Public Routes** (no login wall):
   - `/`, `/app`, `/app/intake`, `/app/opportunities`, `/app/drafts`, `/app/knowledge`, `/app/budget`, `/app/tracker`, `/app/analytics`
   - `/features`, `/demo-user`, `/demo-admin`, `/admin`, `/data`, `/security`, `/architecture`, `/presentation`, `/pitchdeck`, `/audit`, `/docs`
6. **Tier 2 & Tier 3**:
   - 20-case golden set (reporting pass rates with & without fallback), 10 red-team attacks (incl. isolated member->admin 403 check), feedback logging, duplicate hash warnings, conflict flags, CSV/JSON export, optional `bn-BD` voice intake (hidden when `SpeechRecognition` is unavailable).
7. **Verification**:
   - `compile_applet` + `lint_applet`, server health check, all routes returning HTTP 200 HTML, and live `/audit` report persisted.

## Explicit Non-Goals (v1)
- No login wall, passwords, or OAuth sign-in.
- No PDF/OCR binary parser in v1 (paste-text ingestion only).
- No real Firestore dependency required for sandbox boot (in-memory store resets on restart).
- No fake telemetry, fabricated interviews, or unverified compliance claims.
