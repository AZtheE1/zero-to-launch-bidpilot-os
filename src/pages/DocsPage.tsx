import { useState } from 'react';
import { AppShell } from '../components/ui/AppShell.tsx';

const SECTIONS = [
  { id: 'overview', label: 'README & Overview' },
  { id: 'guide-en', label: 'User Guide (English)' },
  { id: 'guide-bn', label: 'ব্যবহার নির্দেশিকা (বাংলা)' },
  { id: 'runbook', label: 'Admin Runbook & Rollback' },
  { id: 'limits', label: 'Known Limits & Release Notes' },
  { id: 'discovery', label: '8 Discovery Questions' },
  { id: 'governance', label: 'Governance & Handover' },
];

export function DocsPage() {
  const [active, setActive] = useState('overview');

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Docs & Handover' }]}>
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sticky left TOC */}
        <aside className="lg:col-span-3">
          <div className="sticky top-[72px] rounded-[8px] border border-[#E2E8F0] bg-white p-2.5">
            <div className="mb-1.5 px-2 text-[11px] font-semibold text-[#64748B]">Contents</div>
            <nav className="flex flex-col gap-0.5">
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={() => setActive(s.id)}
                  className={`rounded-[6px] px-2.5 py-1.5 text-[13px] ${
                    active === s.id ? 'bg-[#F0FDFA] font-medium text-[#0F766E]' : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {s.label}
                </a>
              ))}
            </nav>
          </div>
        </aside>

        {/* Prose */}
        <article className="space-y-8 rounded-[8px] border border-[#E2E8F0] bg-white p-6 text-[14px] leading-relaxed text-[#334155] lg:col-span-9">
          <section id="overview">
            <h1 className="text-[22px] font-semibold text-[#0F172A]">BidPilot OS v1.0.0 — Documentation</h1>
            <p className="mt-2">
              BidPilot OS automates RFP triage, Go/No-Go readiness scoring, Capability KB matching, cited proposal drafting, integer budget tracking, and addenda impact tracking for 10–50 person IT agencies, consultancies, and NGOs in Dhaka.
            </p>
            <p className="mt-2">
              <strong>Architecture summary:</strong> React + Vite + TypeScript frontend served by an Express backend with server-side Gemini calls (<span className="font-mono">@google/genai</span> Interactions API), deterministic fallback parsers, and an auto-issued <span className="font-mono">HttpOnly SameSite=Lax</span> demo session cookie.
            </p>
          </section>

          <section id="guide-en" className="border-t border-[#E2E8F0] pt-6">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">User Guide (English)</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>Open <strong>/app/intake</strong>, pick a preset (e.g., <em>USD Grant</em> or <em>Bangla Lakh RFP</em>) or paste your own text, and click <strong>Extract Clauses</strong>.</li>
              <li>Save the opportunity and inspect clauses in <strong>/app/opportunities</strong>. Set any mandatory clause to <em>missing</em> to verify the 49-point cap and <em>NO_BID_RISK</em> gate.</li>
              <li>Add or edit proof points in <strong>/app/knowledge</strong>; all open requirements re-score automatically via MatchAgent.</li>
              <li>Open <strong>/app/drafts</strong> to generate cited prose referencing strictly top-3 KB records. Try inserting <code>[KB-999]</code> or exceeding the word limit to see approval blocked (HTTP 422).</li>
              <li>Add integer line items in <strong>/app/budget</strong> and log addenda in <strong>/app/tracker</strong> to observe <em>OVER_BUDGET</em> alerts and <em>stale_review</em> flags.</li>
            </ol>
          </section>

          <section id="guide-bn" className="border-t border-[#E2E8F0] pt-6" lang="bn">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">ব্যবহার নির্দেশিকা (বাংলা)</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li><strong>/app/intake</strong> পেজে গিয়ে ইংরেজি বা বাংলা-ইংরেজি দরপত্র পেস্ট করুন অথবা প্রিসেট বাটনে ক্লিক করে <strong>শর্তাবলী আলাদা করুন</strong> চাপুন। বাংলা সংখ্যা (৫,০০,০০০) স্বয়ংক্রিয়ভাবে হিসাব করা হয়।</li>
              <li><strong>/app/opportunities</strong> কমপ্লায়েন্স ম্যাট্রিক্সে যেকোনো বাধ্যতামূলক শর্ত <em>missing</em> করলে স্কোর সর্বোচ্চ ৪৯ এবং অবস্থা <em>NO_BID_RISK</em> হবে।</li>
              <li><strong>/app/knowledge</strong>-এ নতুন সক্ষমতা যোগ বা পরিবর্তন করলে সব খোলা দরপত্রের স্কোর স্বয়ংক্রিয়ভাবে পুনরায় গণনা হয়।</li>
              <li><strong>/app/drafts</strong>-এ সাইটেশনসহ ড্রাফট তৈরি ও যাচাই করুন। ভুল সাইটেশন (<code>[KB-999]</code>) বা শব্দসীমা অতিক্রম করলে অনুমোদন বন্ধ থাকবে।</li>
            </ol>
          </section>

          <section id="runbook" className="border-t border-[#E2E8F0] pt-6">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">Admin Runbook &amp; Rollback</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li><strong>Health check:</strong> <code>GET /api/health</code> returns <code>{`{status, version, ai_enabled, storage_mode, uptime_s}`}</code>.</li>
              <li><strong>Incident response (AI provider outage):</strong> Switch to <code>/demo-admin</code>, open <code>/admin</code>, toggle <strong>Kill Switch: ON</strong> to force deterministic Zero-AI fallback immediately.</li>
              <li><strong>Reset sandbox state:</strong> Click <strong>Reset Demo</strong> in <code>/admin</code> (requires <code>admin</code> role).</li>
              <li><strong>Rollback:</strong> Re-deploy the prior container image tag; in-memory state starts clean from the synthetic seed.</li>
            </ul>
          </section>

          <section id="limits" className="border-t border-[#E2E8F0] pt-6">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">Known Limits &amp; v1.0.0 Release Notes</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>In-memory storage resets on server restart (Firestore optional, not enabled in sandbox).</li>
              <li>No PDF or OCR parser in v1 — paste RFP/grant text directly into <code>/app/intake</code>.</li>
              <li>Pricing tiers, token rates, and 5-year revenue numbers are unverified assumptions/projections.</li>
              <li>Production data residency (bd-dhaka, in-mumbai, eu-west, us-central) is planned / to verify.</li>
            </ul>
          </section>

          <section id="discovery" className="border-t border-[#E2E8F0] pt-6">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">8 Discovery Interview Questions (Zero Invented Interviews)</h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5">
              <li>How many RFPs, donor grants, or e-tenders do you review per month?</li>
              <li>Which mandatory clause most often causes late-stage scramble or disqualification?</li>
              <li>Where are proof points, CVs, ISO/tax docs, and bilingual boilerplates stored today?</li>
              <li>How do you detect stale drafts after a buyer issues a late addendum?</li>
              <li>What share of notices contain Bangla text or lakh-grouped budgets?</li>
              <li>Who approves compliance matrices, budgets, and final submission packages?</li>
              <li>What PII or residency rules apply before pasting notices into cloud AI tools?</li>
              <li>At what monthly price would a 20-minute triage-to-draft workflow pay for itself?</li>
            </ol>
          </section>

          <section id="governance" className="border-t border-[#E2E8F0] pt-6">
            <h2 className="text-[18px] font-semibold text-[#0F172A]">AI Governance &amp; Handover Checklist</h2>
            <p className="mt-2">
              Policy: AI proposes only; human approval is required for requirements, drafts, and submissions. Change control uses versioned prompt IDs (<span className="font-mono">intake_v1</span>, <span className="font-mono">draft_v1</span>) tracked at <code>/architecture</code> and logged overrides in <code>feedback_log</code>.
            </p>
          </section>
        </article>
      </div>
    </AppShell>
  );
}
