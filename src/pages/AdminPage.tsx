import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, ShieldOff } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { ConfirmDialog, Drawer } from '../components/ui/Overlays.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { formatDhakaDateTime } from '../shared/domain.ts';
import type { AiRun, AuditLog, ErrorLog, FeedbackLog } from '../shared/types.ts';

interface AdminOverview {
  ai_runs: AiRun[];
  audit_log: AuditLog[];
  feedback_log: FeedbackLog[];
  error_log: ErrorLog[];
  config: {
    kill_switch: boolean;
    rate_limit_per_hour: number;
    max_input_chars: number;
    storage_mode: string;
    region_note: string;
  };
  circuit: { consecutive_failures: number; circuit_open: boolean; circuit_open_until: string | null };
  health: { status: string; version: string; ai_enabled: boolean; storage_mode: string; uptime_s: number };
}

type TabId = 'runs' | 'config' | 'audit' | 'feedback' | 'errors';

export function AdminPage() {
  const { role, pushToast, refreshSession, refreshOpportunities, refreshKnowledge } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<TabId>('runs');
  const [auditFilter, setAuditFilter] = useState('');
  const [selectedRun, setSelectedRun] = useState<AiRun | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<AdminOverview>('/api/admin/overview');
    setData(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleKillSwitch = async () => {
    if (!data) return;
    try {
      const next = !data.config.kill_switch;
      await apiFetch('/api/admin/kill-switch', {
        method: 'POST',
        body: JSON.stringify({ enabled: next }),
      });
      await Promise.all([load(), refreshSession()]);
      pushToast({ tone: next ? 'warn' : 'success', text: `AI Kill Switch turned ${next ? 'ON (Fallback only)' : 'OFF'}.` });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Admin role required.' });
    }
  };

  const resetDemo = async () => {
    try {
      await apiFetch('/api/admin/reset', { method: 'POST' });
      await Promise.all([load(), refreshOpportunities(), refreshKnowledge()]);
      pushToast({ tone: 'success', text: 'Demo store reset to fresh synthetic seed.' });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Admin role required.' });
    }
  };

  const filteredAudit = (data?.audit_log ?? []).filter((a) =>
    `${a.actor_role} ${a.action} ${a.entity} ${a.entity_id} ${a.detail}`.toLowerCase().includes(auditFilter.toLowerCase()),
  );

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Admin Console' }]}>
      <div className="mx-auto max-w-[1280px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Admin &amp; Operations Console</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Active role: <strong className="capitalize">{role}</strong>. Kill Switch and Reset Demo require the <strong>admin</strong> role (HTTP 403 otherwise).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleKillSwitch()}
              className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-3.5 text-[13px] font-medium ${
                data?.config.kill_switch
                  ? 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
                  : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
              }`}
            >
              <ShieldOff size={14} />
              <span>Kill Switch: {data?.config.kill_switch ? 'ON' : 'OFF'}</span>
            </button>
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#FECACA] bg-white px-3.5 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
            >
              <RotateCcw size={14} />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 rounded-[6px] border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 w-fit">
          {(
            [
              ['runs', `AI Runs (${data?.ai_runs.length ?? 0})`],
              ['config', 'Config & Health'],
              ['audit', `Audit Log (${data?.audit_log.length ?? 0})`],
              ['feedback', `Feedback (${data?.feedback_log.length ?? 0})`],
              ['errors', `Errors (${data?.error_log.length ?? 0})`],
            ] as Array<[TabId, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`h-8 rounded-[5px] px-3 text-[12px] font-medium ${tab === id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'runs' ? (
          <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Run ID</th>
                  <th className="px-3.5 py-2.5 font-medium">Agent</th>
                  <th className="px-3.5 py-2.5 font-medium">Prompt</th>
                  <th className="px-3.5 py-2.5 font-medium">Model Slot</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Tokens</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Latency</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Cost</th>
                  <th className="px-3.5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {(data?.ai_runs ?? []).map((r) => (
                  <tr key={r.id} onClick={() => setSelectedRun(r)} className="cursor-pointer hover:bg-[#F8FAFC]">
                    <td className="px-3.5 py-2.5 font-mono text-[#0F766E]">{r.id}</td>
                    <td className="px-3.5 py-2.5 font-medium">{r.agent}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#475569]">{r.prompt_version}</td>
                    <td className="px-3.5 py-2.5 font-mono text-[#334155]">{r.model}</td>
                    <td className="bp-mono bp-tabular px-3.5 py-2.5 text-right">{r.tokens_in}/{r.tokens_out}</td>
                    <td className="bp-mono bp-tabular px-3.5 py-2.5 text-right">{r.latency_ms}ms</td>
                    <td className="bp-mono bp-tabular px-3.5 py-2.5 text-right">${r.est_cost_usd.toFixed(6)}</td>
                    <td className="px-3.5 py-2.5">
                      <StatusBadge tone={r.status === 'valid' ? 'success' : r.status === 'blocked' ? 'danger' : 'warn'} label={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === 'config' && data ? (
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
            <dl className="divide-y divide-[#E2E8F0] text-[13px]">
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Version</dt><dd className="bp-mono">{data.health.version}</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">AI Enabled</dt><dd className="bp-mono">{String(data.health.ai_enabled)}</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Kill Switch</dt><dd className="bp-mono">{String(data.config.kill_switch)}</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Rate Limit</dt><dd className="bp-mono">{data.config.rate_limit_per_hour} calls / session / hr</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Input Cap</dt><dd className="bp-mono">{data.config.max_input_chars} chars</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Circuit Breaker</dt><dd className="bp-mono">{data.circuit.circuit_open ? 'OPEN' : 'CLOSED'} ({data.circuit.consecutive_failures} failures)</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Storage Mode</dt><dd className="bp-mono">{data.config.storage_mode}</dd></div>
              <div className="flex justify-between py-2.5"><dt className="text-[#475569]">Region Note</dt><dd className="text-right text-[#334155]">{data.config.region_note}</dd></div>
            </dl>
          </div>
        ) : null}

        {tab === 'audit' ? (
          <div className="space-y-3">
            <input
              type="text"
              value={auditFilter}
              onChange={(e) => setAuditFilter(e.target.value)}
              placeholder="Filter audit log by role, action, or entity..."
              className="h-9 w-full max-w-sm rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-[13px]"
            />
            <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    <th className="px-3.5 py-2 font-medium">Time (BST)</th>
                    <th className="px-3.5 py-2 font-medium">Role</th>
                    <th className="px-3.5 py-2 font-medium">Action</th>
                    <th className="px-3.5 py-2 font-medium">Entity</th>
                    <th className="px-3.5 py-2 font-medium">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredAudit.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap px-3.5 py-2 font-mono text-[#475569]">{formatDhakaDateTime(a.created_at)}</td>
                      <td className="px-3.5 py-2 capitalize">{a.actor_role}</td>
                      <td className="px-3.5 py-2 font-mono">{a.action}</td>
                      <td className="px-3.5 py-2 font-mono text-[#475569]">{a.entity}:{a.entity_id}</td>
                      <td className="px-3.5 py-2 text-[#334155]">{a.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {tab === 'feedback' ? (
          <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-3.5 py-2 font-medium">Req ID</th>
                  <th className="px-3.5 py-2 font-medium">Original</th>
                  <th className="px-3.5 py-2 font-medium">Corrected</th>
                  <th className="px-3.5 py-2 font-medium">Reason</th>
                  <th className="px-3.5 py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {(data?.feedback_log ?? []).length === 0 ? (
                  <tr><td colSpan={5} className="px-3.5 py-6 text-center text-[#475569]">Override a requirement coverage status in /app/opportunities to log feedback here.</td></tr>
                ) : (
                  (data?.feedback_log ?? []).map((f) => (
                    <tr key={f.id}>
                      <td className="px-3.5 py-2 font-mono">{f.req_id}</td>
                      <td className="px-3.5 py-2 font-mono text-[#B45309]">{f.original_val}</td>
                      <td className="px-3.5 py-2 font-mono text-[#047857]">{f.corrected_val}</td>
                      <td className="px-3.5 py-2 text-[#334155]">{f.reason}</td>
                      <td className="whitespace-nowrap px-3.5 py-2 font-mono text-[#475569]">{formatDhakaDateTime(f.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : null}

        {tab === 'errors' ? (
          <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <th className="px-3.5 py-2 font-medium">Route</th>
                  <th className="px-3.5 py-2 font-medium">Code</th>
                  <th className="px-3.5 py-2 font-medium">Message</th>
                  <th className="px-3.5 py-2 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {(data?.error_log ?? []).length === 0 ? (
                  <tr><td colSpan={4} className="px-3.5 py-6 text-center text-[#475569]">Zero runtime errors logged.</td></tr>
                ) : (
                  (data?.error_log ?? []).map((e) => (
                    <tr key={e.id}>
                      <td className="px-3.5 py-2 font-mono">{e.route}</td>
                      <td className="px-3.5 py-2 font-mono text-[#B91C1C]">{e.code}</td>
                      <td className="px-3.5 py-2 text-[#334155]">{e.message}</td>
                      <td className="whitespace-nowrap px-3.5 py-2 font-mono text-[#475569]">{formatDhakaDateTime(e.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <Drawer
        open={Boolean(selectedRun)}
        onClose={() => setSelectedRun(null)}
        title={selectedRun ? `AI Run ${selectedRun.id}` : ''}
        subtitle={selectedRun ? `${selectedRun.agent} · ${selectedRun.prompt_version}` : ''}
      >
        {selectedRun ? (
          <dl className="divide-y divide-[#E2E8F0] text-[13px]">
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Input Hash (SHA-256)</dt><dd className="bp-mono">{selectedRun.input_hash}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Model</dt><dd className="bp-mono">{selectedRun.model}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Status</dt><dd className="bp-mono">{selectedRun.status}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Tokens In / Out</dt><dd className="bp-mono">{selectedRun.tokens_in} / {selectedRun.tokens_out}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Latency</dt><dd className="bp-mono">{selectedRun.latency_ms} ms</dd></div>
            <div className="flex justify-between py-2"><dt className="text-[#475569]">Est. Cost</dt><dd className="bp-mono">${selectedRun.est_cost_usd.toFixed(6)}</dd></div>
            <div className="py-2"><dt className="text-[#475569]">Summary (raw PII never stored)</dt><dd className="mt-1 text-[#0F172A]">{selectedRun.summary}</dd></div>
          </dl>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={resetOpen}
        title="Reset Demo Store?"
        description="Restores the seeded synthetic dataset (6 opportunities, 24 requirements, 10 KB entries, 6 drafts, 8 budget items, 2 addenda, 3 memory notes). Requires admin role."
        confirmLabel="Reset Store"
        onConfirm={resetDemo}
        onClose={() => setResetOpen(false)}
      />
    </AppShell>
  );
}
