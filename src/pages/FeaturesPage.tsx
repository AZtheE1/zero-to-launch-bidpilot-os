import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { useApp } from '../lib/appContext.tsx';
import { Link } from '../lib/router.tsx';
import { formatDhakaDateTime } from '../shared/domain.ts';
import { FEATURE_CLAIMS } from '../shared/types.ts';

export function FeaturesPage() {
  const { latestAudit, refreshAudit } = useApp();

  useEffect(() => {
    void refreshAudit();
  }, [refreshAudit]);

  const statusMap = new Map((latestAudit?.features ?? []).map((f) => [f.id, f]));

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Feature Claims (F1-F10)' }]}>
      <div className="mx-auto max-w-[1280px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Feature Claims (F1–F10)</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Verbatim functional claims mapped to deep links and live pass/fail badges populated by the <span className="font-mono">/audit</span> self-test runner.
            </p>
          </div>
          <Link
            to="/audit"
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
          >
            <span>Open Live Self-Tests</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Feature Claim</th>
                <th className="px-4 py-2.5 font-medium">Do</th>
                <th className="px-4 py-2.5 font-medium">Expected Outcome</th>
                <th className="px-4 py-2.5 font-medium">Live Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Deep Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {FEATURE_CLAIMS.map((fc) => {
                const live = statusMap.get(fc.id);
                const badgeTone = live?.status === 'pass' ? 'success' : live?.status === 'fail' ? 'danger' : 'warn';
                const badgeLabel = live?.status === 'pass' ? 'Pass' : live?.status === 'fail' ? 'Fail' : 'Not run';
                return (
                  <tr key={fc.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-semibold text-[#0F766E]">{fc.id}</td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{fc.name}</td>
                    <td className="max-w-[240px] px-4 py-3 text-[#334155]">{fc.action}</td>
                    <td className="max-w-[280px] px-4 py-3 text-[#334155]">{fc.outcome}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge tone={badgeTone} label={badgeLabel} />
                      {live?.checked_at ? (
                        <div className="mt-1 font-mono text-[10px] text-[#475569]">{formatDhakaDateTime(live.checked_at)}</div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link
                        to={fc.where}
                        className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 font-mono text-[12px] text-[#0F766E] hover:bg-[#F0FDFA]"
                      >
                        {fc.where}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
