import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, List } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { Drawer } from '../components/ui/Overlays.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';

interface Slide {
  title: string;
  tag: string;
  bullets: string[];
  callout?: string;
}

const PRESENTATION_SLIDES: Slide[] = [
  { title: 'BidPilot OS', tag: 'Product Walkthrough', bullets: ['AI Grant & RFP Response Automation Platform', 'Built for 10–50 person IT agencies, consultancies, and NGOs in Dhaka', 'Zero login wall sandbox with synthetic English & Bangla-English tenders'] },
  { title: 'The Proposal Bottleneck', tag: 'Problem (Assumption)', bullets: ['Teams spend 18–30 hours reading long notices and copying clauses into spreadsheets', 'One missed mandatory clause or expired deadline causes automatic disqualification', 'Target: cut RFP-paste to human-reviewed draft from 8 hours to under 20 minutes'] },
  { title: 'Deterministic Rules + Grounded AI', tag: 'Design Philosophy', bullets: ['AI parses paraphrased clauses, matches Capability KB, and drafts cited prose', 'Deterministic code owns dates (Asia/Dhaka), integer money, word limits, and Go/No-Go gates', 'Every workflow finishes cleanly in Zero-AI fallback mode when no key is active'] },
  { title: 'Bilingual Intake & Normalization', tag: 'F1 · /app/intake', bullets: ['Normalizes Bengali digits (৫,০০,০০০ → 500000) and lakh-grouped commas before integer math', 'Redacts emails/phones before cross-border model calls', 'Flags missing budget/deadline as null inside unknowns[] — never guesses'] },
  { title: 'Readiness Formula & Hard Cap', tag: 'F2 · /app/opportunities', bullets: ['raw = Math.round(40*M + 30*E + 15*B + 15*T)', 'Worked example: M=0.75, E=0.70, B=1.0, T=1.0 → 81 (GO)', 'Flip one mandatory clause to Missing → capped at 49 (NO_BID_RISK)'] },
  { title: 'Capability KB & 3-Layer Memory', tag: 'F3 · /app/knowledge', bullets: ['Working (ephemeral): triage timer, active opp, filters', 'Confirmed org (team_memory): tone, disclaimers, banned claims', 'Episodic (read-only): historical gap reasons from won/lost/no_bid outcomes'] },
  { title: 'Cited Drafting & Compliance Gates', tag: 'F4–F5 · /app/drafts', bullets: ['DraftAgent receives ONLY top-3 retrieved KB entries + confirmed team_memory', 'ComplianceVerifier extracts [KB-XX] from edited text', 'OVER_LIMIT, EVIDENCE_GAP, or INVALID_CITATION ([KB-999]) blocks approval (HTTP 422)'] },
  { title: 'Integer Budgets & Addenda Tracking', tag: 'F7–F8 · /app/budget · /tracker', bullets: ['Strict integer minor units (USD cents / BDT paisa) with HTTP 400 invalid-item guard', 'Logging an addendum marks affected approved drafts stale_review', 'Expired deadline blocks submission with HTTP 422'] },
  { title: 'Security & Guardrails', tag: 'OWASP LLM-aligned', bullets: ['RFP text treated as DATA; prompt injections neutralized & logged', 'HMAC-signed HttpOnly SameSite=Lax demo cookies with server-side 403 RBAC', '64kb JSON body cap, 8,000-char intake cap, rate limits, admin Kill Switch'] },
  { title: 'Live Verification at /audit', tag: 'F10 · Self-Tests', bullets: ['Runs automatically at server boot against loopback HTTP endpoints', '20 page routes + /api/health, 7 acceptance tests, 20 golden cases, 10 red-team probes', 'Reports golden pass rates honestly both with and without fallback'] },
];

const PITCH_SLIDES: Slide[] = [
  { title: '1. Problem', tag: 'Assumption', bullets: ['Small agencies & NGOs spend 18–30 hours per RFP across fragmented docs and spreadsheets', 'Missing one mandatory pass/fail clause wastes weeks of work', 'Bangla-English notices with lakh-grouped budgets slow manual triage'] },
  { title: '2. Solution', tag: 'Product', bullets: ['One-line pitch: Turn any 40-page RFP or grant notice into a cited, Go/No-Go-verified draft in minutes, without missing a mandatory clause.', 'Deterministic Go/No-Go gate + grounded RAG-lite drafting + addenda staleness alerts'] },
  { title: '3. Product', tag: 'Live Prototype', bullets: ['10 verified features (F1–F10) covering intake, compliance matrix, drafts, KB, budget, tracker, analytics', 'Full bilingual UI (EN | বাংলা) with zero login friction for pilot demos'] },
  { title: '4. Why AI Now', tag: 'Architecture', bullets: ['Rules alone cannot classify paraphrased tender clauses or draft coherent cited responses', 'LLMs alone cannot be trusted with money math, deadlines, or disqualification gates', 'Hybrid ModelGateway + deterministic ComplianceVerifier solves both'] },
  { title: '5. Traction', tag: 'Demo Prototype Only', bullets: ['Current stage: working v1.0.0 interactive sandbox with synthetic demo data', 'Zero invented customer interviews or fabricated revenue claims', 'Ready for weeks 1–4 concierge pilot with 10 local Dhaka firms'] },
  { title: '6. Business Model', tag: 'Projection / Assumption', bullets: ['Free Starter: $0 (2 RFPs) · Team: US$200/mo (US$2,400/yr) · Enterprise: custom', 'Est. cost to serve: US$30/mo (US$360/yr) → 85% gross margin ((200-30)/200)', '5-yr simplified projection (ignoring churn/discounts/ramp): Y1 150 orgs=$0.36M | Y2 1,200=$2.88M | Y3 6,000=$14.40M | Y4 19,000=$45.60M | Y5 42,000=$100.80M'] },
  { title: '7. Market Path', tag: 'Rollout Hypothesis', bullets: ['Local: Dhaka IT agencies, donor NGOs, university research labs', 'National: Bangladesh divisions, Bangla-first UI, tender packs (integrations to validate)', 'Global hypotheses: India, UK, US (rules, privacy & residency to verify)'] },
  { title: '8. Go-To-Market', tag: 'First 100 Customers', bullets: ['Weeks 1–4: pilot with 10 local firms (free concierge import)', 'Weeks 5–8: publish anonymised time-saved metrics', 'Weeks 9–16: partner referrals (25% pilot-to-paid Assumption; LinkedIn & Dhaka communities)'] },
  { title: '9. Competition & Edge', tag: 'Assumption', bullets: ['Generic AI chat tools lack clause-level citation gates, lakh math & Go/No-Go caps', 'Heavy US enterprise RFP suites are priced above 10–50 person South Asian teams', 'BidPilot OS focuses on Bangla-English usability, transparent pricing, and zero hallucinated IDs'] },
  { title: '10. Roadmap', tag: 'Planned', bullets: ['v1.0 (Built): Paste-text intake, Go/No-Go matrix, cited drafts, budgets, addenda, /audit', 'v1.2 (Planned): Read-only MCP server, PDF/OCR ingestion, email/calendar adapters', 'v2.0 (Planned): Tenant SSO, GraphRAG, regional data residency profiles'] },
];

function DeckViewer({ title, slides, isPitch = false }: { title: string; slides: Slide[]; isPitch?: boolean }) {
  const [idx, setIdx] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(slides.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  const slide = slides[idx];

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: title }]}>
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-[20px] font-semibold text-[#0F172A]">{title}</h1>
            {isPitch ? <StatusBadge tone="warn" label="Projection / Assumption" /> : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="bp-mono text-[12px] text-[#475569]">
              {idx + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium"
            >
              <List size={13} /> Slides
            </button>
          </div>
        </div>

        {/* Top progress rail */}
        <div className="h-1.5 w-full overflow-hidden rounded bg-[#E2E8F0]">
          <div
            className="bp-meter-fill h-full bg-[#0F766E]"
            style={{ transform: `scaleX(${(idx + 1) / slides.length})` }}
          />
        </div>

        {/* Slide frame */}
        <div key={idx} className="bp-route-enter flex min-h-[380px] flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-white p-8 sm:p-10">
          <div>
            <div className="mb-3">
              <StatusBadge tone={isPitch ? 'warn' : 'brand'} label={slide.tag} />
            </div>
            <h2 className="text-[28px] font-semibold tracking-tight text-[#0F172A] sm:text-[34px]">{slide.title}</h2>
            <ul className="mt-6 space-y-3 text-[16px] leading-relaxed text-[#334155]">
              {slide.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0F766E]" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-[12px] text-[#475569]">
            <span>Use Left / Right arrow keys to navigate</span>
            <span>BidPilot OS · v1.0.0</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-4 text-[13px] font-medium disabled:opacity-40"
          >
            <ChevronLeft size={15} /> Previous
          </button>
          <button
            type="button"
            disabled={idx === slides.length - 1}
            onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}
            className="inline-flex h-9 items-center gap-1 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white disabled:opacity-40"
          >
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title={`${title} Outline`} widthClass="max-w-[360px]">
        <div className="flex flex-col gap-1">
          {slides.map((s, i) => (
            <button
              key={s.title}
              type="button"
              onClick={() => {
                setIdx(i);
                setDrawerOpen(false);
              }}
              className={`rounded-[6px] px-3 py-2 text-left text-[13px] ${
                i === idx ? 'bg-[#F0FDFA] font-semibold text-[#0F766E]' : 'text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <span className="mr-2 font-mono text-[11px]">{String(i + 1).padStart(2, '0')}</span>
              {s.title}
            </button>
          ))}
        </div>
      </Drawer>
    </AppShell>
  );
}

export function PresentationPage() {
  return <DeckViewer title="Presentation" slides={PRESENTATION_SLIDES} />;
}

export function PitchDeckPage() {
  return <DeckViewer title="Pitch Deck" slides={PITCH_SLIDES} isPitch />;
}
