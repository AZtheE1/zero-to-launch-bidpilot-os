import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { ConfirmDialog } from '../components/ui/Overlays.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';

const TABLES = [
  { name: 'organizations', cls: 'Internal', fields: 'id, name, timezone, currency' },
  { name: 'opportunities', cls: 'Public RFP / Internal', fields: 'id, title, donor, ref_code, content_hash, deadline_utc, ceiling_minor, currency, status, readiness_score, go_no_go, has_conflict, version' },
  { name: 'requirements', cls: 'Public RFP', fields: 'id, opp_id, clause_ref, text, type, weight_pct, word_limit, status, kb_entry_ids[], top_kb_score, owner_role, human_approved, stale, version' },
  { name: 'knowledge_entries', cls: 'Internal KB', fields: 'id, title, category, summary, proof_metric, tags[], approved_by, updated_at, version' },
  { name: 'drafts', cls: 'Internal Draft', fields: 'id, req_id, opp_id, text, cited_entry_ids[], unsupported_claims[], word_count, confidence, status, source, updated_at' },
  { name: 'budget_items', cls: 'Internal Finance', fields: 'id, opp_id, label, qty (int>=1), unit_price_minor (int>=0)' },
  { name: 'comments', cls: 'Internal', fields: 'id, opp_id, req_id, author_role, text, created_at' },
  { name: 'addenda', cls: 'Public RFP', fields: 'id, opp_id, note, new_deadline_utc, affected_clause, created_at' },
  { name: 'team_memory', cls: 'Confirmed Org Memory', fields: 'id, opp_id, scope, preference_note, confirmed_by, version, updated_at' },
  { name: 'ai_runs', cls: 'Hash-Only Telemetry', fields: 'id, agent, prompt_version, model, tokens_in, tokens_out, latency_ms, est_cost_usd, status, input_hash, created_at' },
  { name: 'audit_log', cls: 'Governance Log', fields: 'id, actor_role, action, entity, entity_id, detail, created_at' },
  { name: 'feedback_log', cls: 'Override Ledger', fields: 'id, req_id, original_val, corrected_val, reason, created_at' },
];

export function DataPage() {
  const { opportunities, refreshOpportunities, pushToast } = useApp();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const exportJson = () => {
    window.location.href = '/api/data/export';
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await apiFetch(`/api/opportunities/${deleteId}`, { method: 'DELETE' });
      await refreshOpportunities();
      pushToast({ tone: 'success', text: `Deleted ${deleteId} payload and logged audit event.` });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Reviewer/Admin role required.' });
    }
  };

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Data & Sovereignty' }]}>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Data Dictionary &amp; Sovereignty</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Runtime region: set at deploy time, not verified here; in-memory data resets on restart.
            </p>
          </div>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
          >
            <Download size={14} /> Export JSON
          </button>
        </div>

        {/* Sovereignty Matrix */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
            PII Classification &amp; Residency Profiles
          </div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Data Class</th>
                <th className="px-4 py-2.5 font-medium">Cross-Border AI Egress</th>
                <th className="px-4 py-2.5 font-medium">Retention Policy</th>
                <th className="px-4 py-2.5 font-medium">Residency Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr>
                <td className="px-4 py-2.5 font-medium">Public RFP Notices</td>
                <td className="px-4 py-2.5 text-[#334155]">Allowed after email/phone redaction</td>
                <td className="px-4 py-2.5 text-[#334155]">90-day demo suggestion / Enterprise TTL</td>
                <td className="px-4 py-2.5"><StatusBadge tone="info" label="Planned: bd-dhaka / in-mumbai / eu-west / us-central" /></td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Internal Capability KB</td>
                <td className="px-4 py-2.5 text-[#334155]">Top-3 matched snippets only</td>
                <td className="px-4 py-2.5 text-[#334155]">Versioned until deleted</td>
                <td className="px-4 py-2.5"><StatusBadge tone="warn" label="Zero-training terms: to verify" /></td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-medium">Restricted PII (emails/phones)</td>
                <td className="px-4 py-2.5 text-[#047857]">Masked to [REDACTED_EMAIL]/[REDACTED_PHONE]</td>
                <td className="px-4 py-2.5 text-[#334155]">Never logged; SHA-256 hash stored only</td>
                <td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Data Dictionary */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
            Relational Schema (12 Tables)
          </div>
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="px-4 py-2 font-medium">Table</th>
                <th className="px-4 py-2 font-medium">Classification</th>
                <th className="px-4 py-2 font-medium">Key Fields</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {TABLES.map((tb) => (
                <tr key={tb.name}>
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-[#0F766E]">{tb.name}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-[#334155]">{tb.cls}</td>
                  <td className="px-4 py-2.5 font-mono text-[#475569]">{tb.fields}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Delete Opportunity (Retention Action) */}
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <h2 className="mb-3 text-[14px] font-semibold text-[#0F172A]">Right-to-Delete Opportunity Payload</h2>
          <div className="divide-y divide-[#E2E8F0]">
            {opportunities.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <div>
                  <span className="font-mono text-[12px] text-[#475569]">{o.id}</span> · <span className="font-medium text-[#0F172A]">{o.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteId(o.id)}
                  className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#FECACA] bg-white px-2.5 text-[12px] text-[#B91C1C] hover:bg-[#FEF2F2]"
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={`Delete Opportunity ${deleteId ?? ''}?`}
        description="Deletes the opportunity, its requirements, drafts, budget items, comments, and addenda from memory, recording only the deletion event in audit_log."
        onConfirm={confirmDelete}
        onClose={() => setDeleteId(null)}
      />
    </AppShell>
  );
}
