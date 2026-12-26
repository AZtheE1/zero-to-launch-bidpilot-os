import { useEffect, useState } from 'react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { Skeleton } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { apiFetch } from '../lib/api.ts';

interface AnalyticsPayload {
  win_rate: number;
  no_bid_rate: number;
  total_opportunities: number;
  status_counts: Record<string, number>;
  top_gaps: Array<{ reason: string; count: number }>;
  ai_cost_by_agent: Array<{
    agent: string;
    runs: number;
    tokens_in: number;
    tokens_out: number;
    cost_usd: number;
    fallbacks: number;
  }>;
  total_ai_cost_usd: number;
  total_ai_runs: number;
}

export function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [hoverTip, setHoverTip] = useState<string | null>(null);

  useEffect(() => {
    void apiFetch<AnalyticsPayload>('/api/analytics').then(setData);
  }, []);

  const maxGap = Math.max(1, ...(data?.top_gaps.map((g) => g.count) ?? [1]));
  const statusEntries = Object.entries(data?.status_counts ?? {});
  const maxStatus = Math.max(1, ...statusEntries.map(([, c]) => c));

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t('en', 'navDashboard'), to: '/app' }, { label: 'Analytics' }]}>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Outcome Analytics</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Computed live from OPP-01..06 outcomes and logged model runs. Hover any bar for exact figures.
            </p>
          </div>
          {hoverTip ? (
            <div className="rounded-[6px] border border-[#CBD5E1] bg-white px-3 py-1 font-mono text-[12px] text-[#0F172A]">
              {hoverTip}
            </div>
          ) : null}
        </div>

        {!data ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 w-full" />)}
          </div>
        ) : (
          <>
            {/* KPI strip */}
            <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E8F0] overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white lg:grid-cols-4 lg:divide-y-0">
              <div className="p-4">
                <div className="text-[12px] text-[#475569]">Win Rate (decided)</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#047857]">{data.win_rate}%</div>
                <div className="text-[11px] text-[#475569]">won / (won + lost)</div>
              </div>
              <div className="p-4">
                <div className="text-[12px] text-[#475569]">No-Bid Rate</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#B45309]">{data.no_bid_rate}%</div>
                <div className="text-[11px] text-[#475569]">no_bid / total bids</div>
              </div>
              <div className="p-4">
                <div className="text-[12px] text-[#475569]">Total AI Runs</div>
                <div className="bp-tabular mt-1 text-[24px] font-semibold text-[#0F172A]">{data.total_ai_runs}</div>
                <div className="text-[11px] text-[#475569]">incl. deterministic fallback</div>
              </div>
              <div className="p-4">
                <div className="text-[12px] text-[#475569]">Est. Token Cost</div>
                <div className="bp-mono bp-tabular mt-1 text-[24px] font-semibold text-[#0F172A]">${data.total_ai_cost_usd.toFixed(4)}</div>
                <div className="text-[11px] text-[#475569]">Assumption rates</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* SVG Chart: Opportunity Outcome Breakdown */}
              <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
                <h2 className="mb-4 text-[14px] font-semibold text-[#0F172A]">Opportunities by Status</h2>
                <svg viewBox="0 0 420 200" className="h-[200px] w-full" role="img" aria-label="Opportunities by status bar chart">
                  {statusEntries.map(([st, count], i) => {
                    const barW = 46;
                    const gap = 20;
                    const x = 18 + i * (barW + gap);
                    const h = Math.round((count / maxStatus) * 135);
                    const y = 160 - h;
                    const color =
                      st === 'won' ? '#047857' : st === 'lost' || st === 'no_bid' ? '#B91C1C' : st === 'in_review' ? '#0F766E' : '#3730A3';
                    return (
                      <g
                        key={st}
                        onMouseEnter={() => setHoverTip(`${st}: ${count} opportunity(ies)`)}
                        onMouseLeave={() => setHoverTip(null)}
                        className="cursor-pointer"
                      >
                        <rect x={x} y={y} width={barW} height={Math.max(4, h)} rx={4} fill={color} opacity={0.9} />
                        <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize={12} fontWeight={600} fill="#0F172A">
                          {count}
                        </text>
                        <text x={x + barW / 2} y={182} textAnchor="middle" fontSize={11} fill="#475569">
                          {st.replace('_', ' ')}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* SVG Chart: Top Gap Reasons */}
              <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-5">
                <h2 className="mb-4 text-[14px] font-semibold text-[#0F172A]">Top Gap Reasons (Episodic Memory)</h2>
                <div className="space-y-3">
                  {data.top_gaps.length === 0 ? (
                    <p className="text-[13px] text-[#475569]">No gaps logged yet.</p>
                  ) : (
                    data.top_gaps.map((g) => (
                      <div
                        key={g.reason}
                        onMouseEnter={() => setHoverTip(`${g.reason}: ${g.count}`)}
                        onMouseLeave={() => setHoverTip(null)}
                        className="space-y-1"
                      >
                        <div className="flex justify-between text-[12px]">
                          <span className="text-[#334155]">{g.reason}</span>
                          <span className="bp-mono font-semibold text-[#0F172A]">{g.count}</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded bg-[#F1F5F9]">
                          <div
                            className="bp-meter-fill h-full bg-[#B45309]"
                            style={{ transform: `scaleX(${g.count / maxGap})` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* AI Cost by Agent table */}
            <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
              <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
                Logged AI Runs &amp; Cost by Agent
              </div>
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Agent</th>
                    <th className="px-4 py-2.5 text-right font-medium">Runs</th>
                    <th className="px-4 py-2.5 text-right font-medium">Fallbacks</th>
                    <th className="px-4 py-2.5 text-right font-medium">Tokens In</th>
                    <th className="px-4 py-2.5 text-right font-medium">Tokens Out</th>
                    <th className="px-4 py-2.5 text-right font-medium">Est. Cost (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.ai_cost_by_agent.map((row) => (
                    <tr key={row.agent}>
                      <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.agent}</td>
                      <td className="bp-mono bp-tabular px-4 py-2.5 text-right">{row.runs}</td>
                      <td className="bp-mono bp-tabular px-4 py-2.5 text-right">{row.fallbacks}</td>
                      <td className="bp-mono bp-tabular px-4 py-2.5 text-right">{row.tokens_in}</td>
                      <td className="bp-mono bp-tabular px-4 py-2.5 text-right">{row.tokens_out}</td>
                      <td className="bp-mono bp-tabular px-4 py-2.5 text-right">${row.cost_usd.toFixed(6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
