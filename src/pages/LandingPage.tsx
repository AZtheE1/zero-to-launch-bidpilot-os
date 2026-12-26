import { useState } from 'react';
import { ArrowRight, Check, Copy, FileCheck2, FileInput, PenSquare, ShieldCheck } from 'lucide-react';
import { Link } from '../lib/router.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';

type PreviewTab = 'intake' | 'readiness' | 'draft';

export function LandingPage() {
  const [tab, setTab] = useState<PreviewTab>('intake');
  const [copied, setCopied] = useState(false);

  const launchPost = `We built BidPilot OS to help 10-50 person agencies, consultancies, and NGOs in Dhaka turn any 40-page RFP or donor grant notice into a cited, Go/No-Go-verified draft in minutes—without missing a mandatory clause. Try the zero-login interactive sandbox with synthetic English and Bangla-English tenders.`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <Link to="/" className="whitespace-nowrap shrink-0 text-[16px] font-semibold tracking-tight text-[#0F172A]">
            BidPilot OS
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[#334155] md:flex">
            <Link to="/features" className="whitespace-nowrap shrink-0 hover:text-[#0F172A]">
              Features
            </Link>
            <Link to="/architecture" className="whitespace-nowrap shrink-0 hover:text-[#0F172A]">
              Architecture
            </Link>
            <Link to="/audit" className="whitespace-nowrap shrink-0 hover:text-[#0F172A]">
              Self-Tests
            </Link>
            <Link to="/pitchdeck" className="whitespace-nowrap shrink-0 hover:text-[#0F172A]">
              Pitch Deck
            </Link>
            <Link to="/docs" className="whitespace-nowrap shrink-0 hover:text-[#0F172A]">
              Docs
            </Link>
          </nav>
          <div className="shrink-0">
            <Link
              to="/app"
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium whitespace-nowrap text-white transition-colors hover:bg-[#115E59]"
            >
              <span>Open Workspace</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </Link>
          </div>
        </div>
      </header>

      {/* 2-Column Editorial Hero */}
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <div className="mb-4 text-[12px] font-medium text-[#475569]">
              Dhaka-first RFP automation · English &amp; Bangla-English · Synthetic demo ready
            </div>
            <h1 className="max-w-xl text-[36px] leading-[1.12] font-semibold tracking-tight text-[#0F172A] [text-wrap:balance] sm:text-[44px]">
              Turn any 40-page RFP or grant notice into a cited, Go/No-Go-verified draft in minutes.
            </h1>
            <p className="mt-4 max-w-lg text-[16px] leading-relaxed text-[#334155]">
              Deterministic math owns deadlines, integer budgets, word limits, and mandatory disqualification gates. AI handles clause parsing, capability matching, and cited drafting.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/app"
                className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0F766E] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#115E59]"
              >
                <span>Try Demo</span>
                <ArrowRight size={15} />
              </Link>
              <Link
                to="/architecture"
                className="inline-flex h-10 items-center rounded-[6px] border border-[#CBD5E1] bg-white px-5 text-[14px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9]"
              >
                Architecture
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#475569]">
              <span>Zero login wall</span>
              <span aria-hidden="true">·</span>
              <span>Role sandbox (Member / Reviewer / Admin)</span>
              <span aria-hidden="true">·</span>
              <span>Live fallback mode</span>
            </div>
          </div>

          {/* Right interactive preview with Intake / Readiness / Draft tabs */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                <div className="flex items-center gap-1 rounded-[6px] bg-[#F1F5F9] p-0.5">
                  {(
                    [
                      ['intake', 'Intake'],
                      ['readiness', 'Readiness'],
                      ['draft', 'Draft'],
                    ] as Array<[PreviewTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`h-7 rounded-[5px] px-3 text-[12px] font-medium transition-colors ${
                        tab === id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-[#475569]">OPP-01</span>
              </div>

              <div className="min-h-[260px] p-5">
                {tab === 'intake' ? (
                  <div className="space-y-3 text-[13px]">
                    <div className="text-[12px] font-medium text-[#475569]">Sample mixed Bangla-English notice</div>
                    <p className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 leading-relaxed text-[#334155]">
                      প্রকল্প বাজেট ৫,০০,০০০ টাকা। বাধ্যতামূলক: ট্রেড লাইসেন্স।
                    </p>
                    <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                      <div className="flex items-center justify-between py-2">
                        <span className="text-[#475569]">Parsed ceiling (integer minor)</span>
                        <span className="bp-mono bp-tabular font-semibold text-[#0F172A]">50,000,000 paisa (৳5,00,000)</span>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span className="text-[#475569]">Mandatory clause</span>
                        <span className="font-medium text-[#0F172A]">ট্রেড লাইসেন্স</span>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <span className="text-[#475569]">Missing deadline</span>
                        <span className="font-mono text-[12px] text-[#B45309]">null · flagged in unknowns[]</span>
                      </div>
                    </div>
                  </div>
                ) : null}

                {tab === 'readiness' ? (
                  <div className="space-y-4 text-[13px]">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[12px] text-[#475569]">Deterministic formula: 40M + 30E + 15B + 15T</div>
                        <div className="bp-tabular mt-0.5 text-[28px] font-semibold text-[#0F172A]">81 / 100</div>
                      </div>
                      <StatusBadge tone="success" label="GO" />
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded bg-[#F1F5F9]">
                      <div className="bp-meter-fill h-full bg-[#047857]" style={{ transform: 'scaleX(0.81)' }} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#E2E8F0] pt-3 text-[12px]">
                      <div className="flex justify-between">
                        <span className="text-[#475569]">Mandatory (M · 40%)</span>
                        <span className="bp-mono font-medium">0.75</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#475569]">Evidence (E · 30%)</span>
                        <span className="bp-mono font-medium">0.70</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#475569]">Budget (B · 15%)</span>
                        <span className="bp-mono font-medium">1.00</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#475569]">Time (T · 15%)</span>
                        <span className="bp-mono font-medium">1.00</span>
                      </div>
                    </div>
                    <p className="text-[12px] text-[#475569]">
                      Flip one mandatory clause to Missing and the gate caps readiness at 49 (NO_BID_RISK).
                    </p>
                  </div>
                ) : null}

                {tab === 'draft' ? (
                  <div className="space-y-3 text-[13px]">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#0F172A]">C2.1 · Accessible React/Node UX Plan</span>
                      <span className="bp-mono text-[12px] text-[#047857]">38 / 120 words</span>
                    </div>
                    <p className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 leading-relaxed text-[#334155]">
                      Example Agency Ltd. delivers accessible React/Node portals engineered for low-bandwidth health reporting <strong className="font-mono text-[#0F766E]">[KB-02]</strong> with bilingual Bangla and English workflows <strong className="font-mono text-[#0F766E]">[KB-03]</strong> aligned with WCAG AA design checks <strong className="font-mono text-[#0F766E]">[KB-10]</strong>.
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <StatusBadge tone="success" label="Citations valid · Approve ready" />
                      <span className="text-[#475569]">Forged [KB-999] blocked (HTTP 422)</span>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle dot-grid 3-step strip */}
      <section className="bp-dot-grid border-y border-[#E2E8F0] bg-[#F1F5F9]/60 py-12">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { icon: FileInput, title: '01. Ingest & Normalize', desc: 'Paste English or Bangla-English notices. PII is redacted, Bengali digits and lakh commas normalize cleanly, and prompt injections are ignored.' },
              { icon: ShieldCheck, title: '02. Score & Gate Go/No-Go', desc: 'RAG-lite matches clauses to approved Capability KB records. Any missing mandatory clause triggers NO_BID_RISK and caps readiness at 49.' },
              { icon: PenSquare, title: '03. Draft, Verify & Approve', desc: 'Generate cited responses referencing strictly top-3 KB entries. ComplianceVerifier blocks word-limit overruns and forged citations before human sign-off.' },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
                  <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#F0FDFA] text-[#0F766E]">
                    <Icon size={16} strokeWidth={1.75} />
                  </div>
                  <h2 className="text-[15px] font-semibold text-[#0F172A]">{step.title}</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569]">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Assumptions & Launch Message */}
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="text-[20px] font-semibold text-[#0F172A]">Transparent Assumptions</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#475569]">
              Every figure in BidPilot OS is labeled as synthetic demo data, projection, or assumption until validated with Dhaka pilot teams.
            </p>
            <dl className="mt-5 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] text-[13px]">
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#475569]">Triage baseline vs target (Assumption)</dt>
                <dd className="bp-tabular font-medium text-[#0F172A]">8 hrs → &lt;20 min</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#475569]">Storage mode</dt>
                <dd className="font-mono text-[12px] text-[#0F172A]">In-memory seeded (resets on restart)</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#475569]">Pricing model (Assumption)</dt>
                <dd className="bp-tabular font-medium text-[#0F172A]">Free / US$200/mo Team</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-[#475569]">AI availability</dt>
                <dd className="font-medium text-[#0F172A]">Server-side Gemini + deterministic fallback</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-semibold text-[#0F172A]">Launch Message</h2>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(launchPost);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  } catch {
                    setCopied(false);
                  }
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
              >
                {copied ? <Check size={13} className="text-[#047857]" /> : <Copy size={13} />}
                <span>{copied ? 'Copied' : 'Copy post'}</span>
              </button>
            </div>
            <p className="mt-3 rounded-[8px] border border-[#E2E8F0] bg-white p-4 text-[14px] leading-relaxed text-[#334155]">
              {launchPost}
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-[13px]">
              <Link to="/demo-user" className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline">
                <FileCheck2 size={14} /> Activate Reviewer Sandbox
              </Link>
              <Link to="/demo-admin" className="inline-flex items-center gap-1 font-medium text-[#0F766E] hover:underline">
                <ShieldCheck size={14} /> Activate Admin Sandbox
              </Link>
              <Link to="/pitchdeck" className="inline-flex items-center gap-1 font-medium text-[#334155] hover:underline">
                View Pitch Deck →
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-white py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 text-[12px] text-[#475569] sm:flex-row sm:items-center sm:px-6">
          <div>BidPilot OS · Synthetic Demo Data · No real customer records</div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/features" className="hover:text-[#0F172A]">Features</Link>
            <Link to="/security" className="hover:text-[#0F172A]">Security</Link>
            <Link to="/data" className="hover:text-[#0F172A]">Data &amp; Sovereignty</Link>
            <Link to="/presentation" className="hover:text-[#0F172A]">Presentation</Link>
            <Link to="/audit" className="hover:text-[#0F172A]">Self-Tests</Link>
            <Link to="/docs" className="hover:text-[#0F172A]">Docs</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
