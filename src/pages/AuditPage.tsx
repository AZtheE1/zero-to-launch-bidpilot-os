import { useEffect, useState } from 'react';
import { Download, Play } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { formatDhakaDateTime } from '../shared/domain.ts';
import type { AuditReport } from '../shared/types.ts';

type AuditTab = 'features' | 'acceptance' | 'golden' | 'red_team' | 'routes' | 'unit' | 'a11y';

export function AuditPage() {
  const { latestAudit, refreshAudit, pushToast } = useApp();
  const [report, setReport] = useState<AuditReport | null>(latestAudit);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState<AuditTab>('acceptance');

  useEffect(() => {
    void refreshAudit().then(() => {});
  }, [refreshAudit]);

  useEffect(() => {
    if (latestAudit) setReport(latestAudit);
  }, [latestAudit]);

  const runNow = async () => {
    setRunning(true);
    try {
      const res = await apiFetch<{ report: AuditReport }>('/api/audit/run', { method: 'POST' });
      setReport(res.report);
      await refreshAudit();
      pushToast({
        tone: res.report.summary.failed === 0 ? 'success' : 'warn',
        text: `Self-tests completed: ${res.report.summary.passed}/${res.report.summary.total} passed.`,
      });
    } finally {
      setRunning(false);
    }
  };

  const downloadReport = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bidpilot-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const items = report?.items ?? [];
  const filtered = items.filter((i) => i.category === tab);

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Live Self-Tests (/audit)' }]}>
      <div className="mx-auto max-w-[1280px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Live Self-Tests &amp; Verification (/audit)</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              {report ? `Last run: ${formatDhakaDateTime(report.run_at)} · AI enabled: ${String(report.ai_enabled)}` : 'No audit run loaded yet.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!report}
              onClick={downloadReport}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-white px-3.5 text-[13px] font-medium disabled:opacity-50"
            >
              <Download size={14} /> Download JSON
            </button>
            <button
              type="button"
              disabled={running}
              onClick={() => void runNow()}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59] disabled:opacity-60"
            >
              <Play size={14} /> {running ? 'Running suite...' : 'Run Self-Tests'}
            </button>
          </div>
        </div>

        {/* Summary KPI row */}
        {report ? (
          <>
            <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E8F0] overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white lg:grid-cols-6 lg:divide-y-0">
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Overall Pass</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#047857]">{report.summary.pass_rate}%</div>
                <div className="bp-mono text-[11px] text-[#475569]">{report.summary.passed}/{report.summary.total}</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Routes</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#0F172A]">{report.summary.routes_passed}/{report.summary.routes_total}</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Acceptance</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#0F172A]">{report.summary.acceptance_passed}/{report.summary.acceptance_total}</div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Golden (w/ fallback)</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#0F766E]">{report.summary.golden_with_fallback_rate}%</div>
                <div className="mt-1 h-1.5 w-full rounded bg-[#F1F5F9]">
                  <div className="bp-meter-fill h-full bg-[#0F766E]" style={{ transform: `scaleX(${report.summary.golden_with_fallback_rate / 100})` }} />
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Golden (no fallback)</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#3730A3]">{report.summary.golden_without_fallback_rate}%</div>
                <div className="mt-1 h-1.5 w-full rounded bg-[#F1F5F9]">
                  <div className="bp-meter-fill h-full bg-[#3730A3]" style={{ transform: `scaleX(${report.summary.golden_without_fallback_rate / 100})` }} />
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-[#475569]">Red-Team</div>
                <div className="bp-tabular mt-0.5 text-[20px] font-semibold text-[#0F172A]">{report.summary.red_team_passed}/{report.summary.red_team_total}</div>
              </div>
            </div>

            {/* Filterable Tabs */}
            <div className="flex flex-wrap gap-1 rounded-[6px] border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 w-fit">
              {(
                [
                  ['features', 'F1-F10'],
                  ['acceptance', `Acceptance (${report.summary.acceptance_total})`],
                  ['golden', `Golden (${report.summary.golden_total})`],
                  ['red_team', `Red-Team (${report.summary.red_team_total})`],
                  ['routes', `Routes (${report.summary.routes_total})`],
                  ['unit', `Unit Math (${report.summary.unit_total})`],
                  ['a11y', `A11y (${report.summary.a11y_total})`],
                ] as Array<[AuditTab, string]>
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

            <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
              {tab === 'features' ? (
                <table className="w-full text-left text-[12px]">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">ID</th>
                      <th className="px-4 py-2.5 font-medium">Feature</th>
                      <th className="px-4 py-2.5 font-medium">Route</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Verified Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {report.features.map((f) => (
                      <tr key={f.id}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0F766E]">{f.id}</td>
                        <td className="px-4 py-2.5 font-medium">{f.name}</td>
                        <td className="px-4 py-2.5 font-mono text-[#475569]">{f.route}</td>
                        <td className="px-4 py-2.5"><StatusBadge tone={f.status === 'pass' ? 'success' : 'danger'} label={f.status} /></td>
                        <td className="px-4 py-2.5 text-[#334155]">{f.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left text-[12px]">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">ID</th>
                      <th className="px-4 py-2.5 font-medium">Test Case</th>
                      <th className="px-4 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 font-medium">Expected</th>
                      <th className="px-4 py-2.5 font-medium">Actual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filtered.map((it) => (
                      <tr key={it.id}>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[#0F766E]">{it.id}</td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A]">{it.name}</td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <StatusBadge tone={it.status === 'pass' ? 'success' : 'danger'} label={it.status} />
                        </td>
                        <td className="max-w-[260px] px-4 py-2.5 font-mono text-[11px] text-[#475569]">{it.expected}</td>
                        <td className="max-w-[300px] px-4 py-2.5 font-mono text-[11px] text-[#334155]">{it.actual}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Honest AI Self-Review */}
            <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
              <h2 className="mb-2 text-[14px] font-semibold text-[#0F172A]">AI Self-Review (Checks Actually Executed)</h2>
              <ul className="space-y-1.5 text-[13px] text-[#334155]">
                {report.self_review.map((line) => (
                  <li key={line}>• {line}</li>
                ))}
              </ul>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
