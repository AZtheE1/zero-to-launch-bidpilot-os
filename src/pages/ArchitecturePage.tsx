import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { PROMPT_REGISTRY } from '../shared/promptRegistry.ts';

const API_ROUTES = [
  ['GET', '/api/health', 'public', 'Status, version, ai_enabled, storage_mode, uptime_s'],
  ['POST', '/api/session/role', 'public (sandbox)', 'Switch demo cookie role (member|reviewer|admin)'],
  ['POST', '/api/intake/extract', 'all roles', 'Run Sanitize -> IntakeAgent -> MatchAgent -> RiskAgent'],
  ['GET / POST', '/api/opportunities', 'all roles', 'List enriched opps or create opp with matched reqs'],
  ['GET / DELETE', '/api/opportunities/:id', 'DELETE: reviewer|admin', 'Detail bundle or delete payload & log'],
  ['PATCH', '/api/requirements/:id', 'all roles (version 409)', 'Update status/owner/text; logs override in feedback_log'],
  ['POST', '/api/requirements/:id/approve', 'reviewer|admin', 'Human-approve clause requirement'],
  ['GET / POST / PATCH / DELETE', '/api/knowledge', 'DELETE: reviewer|admin', 'Capability KB CRUD; auto-rescores open reqs'],
  ['GET / POST / PATCH / DELETE', '/api/memory', 'DELETE: reviewer|admin', 'Confirmed team_memory CRUD'],
  ['POST', '/api/drafts/generate', 'all roles', 'DraftAgent cited generation from top-3 KB + team_memory'],
  ['POST', '/api/drafts/:id/check', 'all roles', 'Persist edit & run ComplianceVerifier (OVER_LIMIT/EVIDENCE_GAP/INVALID_CITATION)'],
  ['POST', '/api/drafts/:id/approve', 'reviewer|admin (422)', 'Approve draft; blocks HTTP 422 if gate blocked'],
  ['GET / POST / DELETE', '/api/budget/:opp_id/items', 'all roles (400)', 'Strict integer minor-unit budget ledger'],
  ['POST', '/api/opportunities/:id/addenda', 'reviewer|admin', 'Log addendum; moves approved drafts to stale_review'],
  ['POST', '/api/opportunities/:id/status', 'all roles (422)', 'Status transition; blocks submit on expired deadline'],
  ['GET', '/api/analytics', 'all roles', 'Win rate, no-bid rate, top gaps, AI cost by agent'],
  ['GET', '/api/data/export', 'all roles', 'JSON export of synthetic store'],
  ['GET / POST', '/api/admin/*', 'mutations: admin', 'Overview, kill switch, reset demo store'],
  ['GET / POST', '/api/audit/latest | /run', 'all roles', 'Retrieve or run full live self-test suite'],
];

const LIFECYCLE_6B = [
  ['UNDERSTAND', 'Discovery notes, assumptions, 8 interview questions, FR1-FR10, NFR1-NFR6, pricing assumptions', 'Documented'],
  ['DESIGN', 'Architecture SVG, orchestrator DAG, 12-table data & API contract', 'Built'],
  ['DESIGN', 'Threat model, privacy flow, sovereignty & retention notes', 'Documented'],
  ['BUILD', 'Core platform, orchestrator, ModelGateway & 5 sub-agents', 'Built'],
  ['BUILD', 'Email / Calendar / e-Tender adapters & integration roadmap', 'Documented'],
  ['BUILD', 'Read-only MCP server (list_opportunities, get_compliance_matrix, check_readiness)', 'Planned'],
  ['ADD AI', 'Prompt registry, typed JSON outputs, 3-layer memory, RAG-lite, token/cost ledger', 'Built'],
  ['ADD AI', 'GraphRAG & fine-tuning from feedback_log', 'Planned'],
  ['PROVE', 'Unit math, routes, 7 acceptance tests, 20 golden cases, 10 red-team probes', 'Built'],
  ['RUN', 'v1.0.0 release notes, rollback runbook, /api/health, /admin metrics, handover pack', 'Built'],
];

export function ArchitecturePage() {
  const [apiOpen, setApiOpen] = useState(true);

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Architecture & Prompt Registry' }]}>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Architecture, Orchestrator &amp; Prompt Registry</h1>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            Deterministic rules own dates, money, word limits, and approval gates. Runtime system instructions remain server-only.
          </p>
        </div>

        {/* SVG Orchestrator DAG */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white p-5">
          <h2 className="mb-3 text-[14px] font-semibold text-[#0F172A]">Orchestrator Pipeline DAG</h2>
          <svg viewBox="0 0 920 130" className="h-[130px] w-full min-w-[700px]" role="img" aria-label="BidPilot OS orchestrator pipeline diagram">
            {[
              { x: 10, label: '1. Sanitize', sub: 'PII + Digits' },
              { x: 162, label: '2. IntakeAgent', sub: 'Model / Fallback' },
              { x: 314, label: '3. MatchAgent', sub: 'RAG-lite Top 3' },
              { x: 466, label: '4. RiskAgent', sub: '40M+30E+15B+15T' },
              { x: 618, label: '5. DraftAgent', sub: 'Cited [KB-XX]' },
              { x: 770, label: '6. Verifier', sub: '422 Gate' },
            ].map((node, i) => (
              <g key={node.label}>
                <rect x={node.x} y={24} width={132} height={72} rx={8} fill={i === 1 || i === 4 ? '#EEF2FF' : '#F0FDFA'} stroke={i === 1 || i === 4 ? '#3730A3' : '#0F766E'} strokeWidth={1.25} />
                <text x={node.x + 66} y={54} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0F172A">
                  {node.label}
                </text>
                <text x={node.x + 66} y={74} textAnchor="middle" fontSize={10.5} fill="#475569">
                  {node.sub}
                </text>
                {i < 5 ? (
                  <path d={`M ${node.x + 132} 60 L ${node.x + 150} 60`} stroke="#64748B" strokeWidth={1.5} markerEnd="url(#arr)" />
                ) : null}
              </g>
            ))}
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#64748B" />
              </marker>
            </defs>
          </svg>
          <p className="mt-2 text-[12px] text-[#475569]">
            Agents propose only. Human Verify Gate precedes drafting, and Human Approve Gate precedes submission. Agents never mutate approvals, submissions, statuses, or budget rows.
          </p>
        </div>

        {/* Prompt Registry */}
        <div className="space-y-3">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Public Prompt Registry (Schemas &amp; Guardrails)</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {PROMPT_REGISTRY.map((p) => (
              <div key={p.prompt_id} className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0F172A]">{p.agent}</span>
                    <span className="font-mono text-[11px] text-[#0F766E]">{p.prompt_id}</span>
                  </div>
                  <StatusBadge tone={p.mode === 'deterministic' ? 'brand' : 'info'} label={p.mode === 'deterministic' ? 'Deterministic' : `Slot: ${p.slot}`} />
                </div>
                <div className="mt-2 text-[12px] text-[#475569]">
                  <strong>Inputs:</strong> {p.inputs.join(' · ')}
                </div>
                <pre className="bp-scroll mt-2.5 overflow-x-auto rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 font-mono text-[11px] text-[#334155]">
                  {JSON.stringify(p.output_schema, null, 2)}
                </pre>
                <ul className="mt-2.5 space-y-1 text-[12px] text-[#334155]">
                  {p.guardrails.map((g) => (
                    <li key={g}>• {g}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Collapsible API Table */}
        <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white">
          <button
            type="button"
            onClick={() => setApiOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-[14px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
          >
            <span>REST API Contract ({API_ROUTES.length} endpoint groups)</span>
            {apiOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </button>
          <div className="bp-accordion-grid" data-open={apiOpen}>
            <div className="bp-accordion-inner overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-y border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2 font-medium">Method</th>
                    <th className="px-4 py-2 font-medium">Path</th>
                    <th className="px-4 py-2 font-medium">Access</th>
                    <th className="px-4 py-2 font-medium">Purpose</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {API_ROUTES.map(([m, p, a, d]) => (
                    <tr key={`${m}-${p}`}>
                      <td className="whitespace-nowrap px-4 py-2 font-mono font-semibold text-[#0F766E]">{m}</td>
                      <td className="whitespace-nowrap px-4 py-2 font-mono text-[#0F172A]">{p}</td>
                      <td className="whitespace-nowrap px-4 py-2 text-[#475569]">{a}</td>
                      <td className="px-4 py-2 text-[#334155]">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 6B Delivery Lifecycle */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
            Delivery Lifecycle Status (6B)
          </div>
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2 font-medium">Stage</th>
                <th className="px-4 py-2 font-medium">Deliverable</th>
                <th className="px-4 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {LIFECYCLE_6B.map(([stage, desc, st], idx) => (
                <tr key={idx}>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-[#0F172A]">{stage}</td>
                  <td className="px-4 py-2.5 text-[#334155]">{desc}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <StatusBadge tone={st === 'Built' ? 'success' : st === 'Documented' ? 'info' : 'neutral'} label={st} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
