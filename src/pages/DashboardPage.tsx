import { useEffect, useState } from 'react';
import { ArrowRight, Clock, RotateCcw } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { GoNoGoBadge, MoneyText, Skeleton, StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { Link } from '../lib/router.tsx';
import { formatDhakaDate } from '../shared/domain.ts';
import type { AuditLog } from '../shared/types.ts';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DashboardPage() {
  const { lang, opportunities, loading, triageSeconds, resetTriageTimer, setActiveOppId } = useApp();
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const res = await apiFetch<{ audit_log: AuditLog[] }>('/api/admin/overview');
        setAuditLogs(res.audit_log.slice(0, 8));
      } finally {
        setAuditLoading(false);
      }
    })();
  }, []);

  const activeOpps = opportunities.filter((o) => o.status === 'draft' || o.status === 'in_review');
  const urgentOrRisk = opportunities.filter(
    (o) => o.breakdown.deadline_flag === 'URGENT' || o.go_no_go === 'NO_BID_RISK' || o.has_conflict || o.stale_draft_count > 0,
  );
  const opp01 = opportunities.find((o) => o.id === 'OPP-01') ?? opportunities[0];
  const totalMand = opportunities.reduce((a, o) => a + o.mandatory_count, 0);
  const totalMandApproved = opportunities.reduce((a, o) => a + o.mandatory_approved, 0);

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard') }]} showOppBar>
      <div className="mx-auto max-w-[1280px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">{t(lang, 'navDashboard')}</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Monitor bid readiness, mandatory verification coverage, and pending addenda across synthetic opportunities.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px]">
            <Clock size={14} className="text-[#0F766E]" />
            <span className="text-[#475569]">{t(lang, 'triageTimer')}:</span>
            <span className="bp-mono bp-tabular font-semibold text-[#0F172A]">{formatTimer(triageSeconds)}</span>
            <span className="text-[#64748B]">/ 20:00 target</span>
            <button
              type="button"
              onClick={resetTriageTimer}
              title="Reset triage timer"
              className="ml-1 rounded p-0.5 text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>

        {/* 4 flat hairline KPI cells */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E8F0] overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white lg:grid-cols-4 lg:divide-y-0">
          {loading ? (
            [1, 2, 3, 4].map((i) => (
              <div key={i} className="p-4">
                <Skeleton className="mb-2 h-3 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))
          ) : (
            <>
              <div className="p-4">
                <div className="text-[12px] font-medium text-[#475569]">{t(lang, 'kpiActiveOpps')}</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#0F172A]">{activeOpps.length}</div>
                <div className="mt-1 text-[12px] text-[#475569]">of {opportunities.length} total records</div>
              </div>
              <div className="p-4">
                <div className="text-[12px] font-medium text-[#475569]">{t(lang, 'kpiUrgent')}</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#B45309]">{urgentOrRisk.length}</div>
                <div className="mt-1 text-[12px] text-[#475569]">URGENT, conflict, or stale</div>
              </div>
              <div className="p-4">
                <div className="text-[12px] font-medium text-[#475569]">{t(lang, 'kpiApproved')}</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#047857]">
                  {totalMandApproved}/{totalMand}
                </div>
                <div className="mt-1 text-[12px] text-[#475569]">
                  {totalMand > 0 ? Math.round((totalMandApproved / totalMand) * 100) : 0}% human-verified
                </div>
              </div>
              <div className="p-4">
                <div className="text-[12px] font-medium text-[#475569]">{t(lang, 'kpiReadiness')}</div>
                <div className="mt-1 flex items-center gap-2.5">
                  <span className="bp-tabular text-[24px] font-semibold text-[#0F172A]">{opp01?.readiness_score ?? 0}</span>
                  {opp01 ? <GoNoGoBadge value={opp01.go_no_go} /> : null}
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-[#F1F5F9]">
                  <div
                    className={`bp-meter-fill h-full ${
                      opp01?.go_no_go === 'GO' ? 'bg-[#047857]' : opp01?.go_no_go === 'REVIEW' ? 'bg-[#B45309]' : 'bg-[#B91C1C]'
                    }`}
                    style={{ transform: `scaleX(${(opp01?.readiness_score ?? 0) / 100})` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Needs Action Today */}
          <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
              <h2 className="text-[14px] font-semibold text-[#0F172A]">{t(lang, 'needsAction')}</h2>
              <Link to="/app/opportunities" className="text-[12px] font-medium text-[#0F766E] hover:underline">
                View Matrix →
              </Link>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {opportunities.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-[#F8FAFC]">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#475569]">{o.id}</span>
                      <span className="truncate text-[14px] font-medium text-[#0F172A]">{o.title}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[#475569]">
                      <span>{o.donor}</span>
                      <span>·</span>
                      <span>Due {formatDhakaDate(o.deadline_utc)}</span>
                      <span>·</span>
                      <MoneyText minor={o.ceiling_minor} currency={o.currency} compact />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {o.breakdown.deadline_flag === 'URGENT' ? <StatusBadge tone="warn" label="URGENT" /> : null}
                    {o.breakdown.deadline_flag === 'EXPIRED' ? <StatusBadge tone="danger" label="EXPIRED" /> : null}
                    {o.stale_draft_count > 0 ? <StatusBadge tone="warn" label={`${o.stale_draft_count} stale`} /> : null}
                    <GoNoGoBadge value={o.go_no_go} />
                    <Link
                      to="/app/opportunities"
                      onClick={() => setActiveOppId(o.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
                    >
                      <span>Open</span>
                      <ArrowRight size={12} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Audit Activity */}
          <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
              <h2 className="text-[14px] font-semibold text-[#0F172A]">{t(lang, 'recentAudit')}</h2>
              <Link to="/admin" className="text-[12px] font-medium text-[#0F766E] hover:underline">
                Admin Log →
              </Link>
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {auditLoading ? (
                <div className="space-y-3 p-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : (
                auditLogs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#0F172A]">
                        {log.action} · <span className="font-mono text-[11px] text-[#475569]">{log.entity_id}</span>
                      </span>
                      <span className="font-mono text-[11px] capitalize text-[#475569]">{log.actor_role}</span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#475569]">{log.detail}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
