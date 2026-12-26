import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, MessageSquare, Search } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { Drawer, Popover } from '../components/ui/Overlays.tsx';
import { EmptyState, GoNoGoBadge, Skeleton, StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { formatDhakaDateTime } from '../shared/domain.ts';
import type { CommentItem, ReadinessBreakdown, Requirement, RequirementStatus } from '../shared/types.ts';

interface OppDetail {
  requirements: Requirement[];
  comments: CommentItem[];
  breakdown: ReadinessBreakdown;
}

export function OpportunitiesPage() {
  const { lang, activeOppId, refreshOpportunities, pushToast, role } = useApp();
  const [detail, setDetail] = useState<OppDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'mandatory' | 'scored' | 'info'>('all');
  const [selectedReq, setSelectedReq] = useState<Requirement | null>(null);
  const [commentText, setCommentText] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [pulseScore, setPulseScore] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<OppDetail>(`/api/opportunities/${activeOppId}`);
      setDetail(res);
      if (selectedReq) {
        const refreshed = res.requirements.find((r) => r.id === selectedReq.id) ?? null;
        setSelectedReq(refreshed);
      }
    } finally {
      setLoading(false);
    }
  }, [activeOppId]);

  useEffect(() => {
    setSelectedReq(null);
    void loadDetail();
  }, [activeOppId, loadDetail]);

  const updateRequirement = async (req: Requirement, patch: Partial<Requirement> & { reason?: string }) => {
    try {
      const res = await apiFetch<{ requirement: Requirement; breakdown: ReadinessBreakdown }>(`/api/requirements/${req.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, version: req.version }),
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              breakdown: res.breakdown,
              requirements: prev.requirements.map((x) => (x.id === req.id ? res.requirement : x)),
            }
          : prev,
      );
      if (selectedReq?.id === req.id) setSelectedReq(res.requirement);
      setPulseScore(true);
      window.setTimeout(() => setPulseScore(false), 300);
      await refreshOpportunities();
      if (res.breakdown.capped_by_mandatory) {
        pushToast({ tone: 'danger', text: `NO_BID_RISK: Mandatory gap caps readiness at ${res.breakdown.readiness_score}.` });
      } else {
        pushToast({ tone: 'success', text: `Updated ${req.clause_ref} (v${res.requirement.version}).` });
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        pushToast({ tone: 'warn', text: 'Version conflict (HTTP 409). Reloaded latest clause.' });
        void loadDetail();
        return;
      }
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Update failed.' });
    }
  };

  const approveReq = async (req: Requirement) => {
    try {
      const res = await apiFetch<{ requirement: Requirement; breakdown: ReadinessBreakdown }>(`/api/requirements/${req.id}/approve`, {
        method: 'POST',
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              breakdown: res.breakdown,
              requirements: prev.requirements.map((x) => (x.id === req.id ? res.requirement : x)),
            }
          : prev,
      );
      setSelectedReq(res.requirement);
      await refreshOpportunities();
      pushToast({ tone: 'success', text: `Human-approved ${req.clause_ref} as ${role}.` });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Approval blocked.' });
    }
  };

  const postComment = async () => {
    if (!selectedReq || !commentText.trim()) return;
    try {
      const res = await apiFetch<{ comment: CommentItem }>('/api/comments', {
        method: 'POST',
        body: JSON.stringify({ opp_id: activeOppId, req_id: selectedReq.id, text: commentText.trim() }),
      });
      setDetail((prev) => (prev ? { ...prev, comments: [res.comment, ...prev.comments] } : prev));
      setCommentText('');
      pushToast({ tone: 'success', text: 'Comment posted.' });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Could not post comment.' });
    }
  };

  const filtered = useMemo(() => {
    const reqs = detail?.requirements ?? [];
    const q = search.trim().toLowerCase();
    return reqs.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (q && !`${r.clause_ref} ${r.text} ${r.owner_role} ${r.kb_entry_ids.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [detail, search, typeFilter]);

  const bd = detail?.breakdown;

  return (
    <AppShell
      breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard'), to: '/app' }, { label: t(lang, 'navOpportunities') }]}
      showOppBar
    >
      <div className="mx-auto max-w-[1320px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Compliance Matrix</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Set any mandatory clause to <strong>missing</strong> to trigger the deterministic 49-point cap and NO_BID_RISK gate.
            </p>
          </div>
          {bd ? (
            <div className="flex items-center gap-4 rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2.5">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#475569]">
                  <span>Readiness Score</span>
                  <Popover
                    align="right"
                    trigger={({ toggle }) => (
                      <button type="button" onClick={toggle} aria-label="Show readiness formula breakdown" className="text-[#475569] hover:text-[#0F172A]">
                        <Info size={13} />
                      </button>
                    )}
                  >
                    {() => (
                      <div className="space-y-1.5 text-[12px]">
                        <div className="font-semibold text-[#0F172A]">40M + 30E + 15B + 15T</div>
                        <div className="flex justify-between gap-4"><span className="text-[#475569]">Mandatory (M)</span><span className="bp-mono">{bd.M}</span></div>
                        <div className="flex justify-between gap-4"><span className="text-[#475569]">Evidence (E)</span><span className="bp-mono">{bd.E}</span></div>
                        <div className="flex justify-between gap-4"><span className="text-[#475569]">Budget (B)</span><span className="bp-mono">{bd.B}</span></div>
                        <div className="flex justify-between gap-4"><span className="text-[#475569]">Time (T)</span><span className="bp-mono">{bd.T}</span></div>
                        <div className="border-t border-[#E2E8F0] pt-1 flex justify-between"><span className="text-[#475569]">Raw score</span><span className="bp-mono">{bd.raw_score}</span></div>
                        {bd.capped_by_mandatory ? (
                          <div className="text-[#B91C1C]">Capped at 49 (mandatory missing/non_compliant)</div>
                        ) : null}
                      </div>
                    )}
                  </Popover>
                </div>
                <div className={`bp-tabular text-[22px] font-semibold text-[#0F172A] ${pulseScore ? 'bp-pulse-once' : ''}`}>
                  {bd.readiness_score} / 100
                </div>
              </div>
              <GoNoGoBadge value={bd.go_no_go} />
            </div>
          ) : null}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-[6px] border border-[#E2E8F0] bg-[#F1F5F9] p-0.5">
            {(['all', 'mandatory', 'scored', 'info'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`h-8 rounded-[5px] px-3 text-[12px] font-medium capitalize transition-colors ${
                  typeFilter === tp ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tp}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter clauses, owners, KB..."
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] bg-white pr-3 pl-8 text-[13px]"
            />
          </div>
        </div>

        {/* Sticky-header Compliance Matrix table */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          {loading ? (
            <div className="space-y-3 p-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t(lang, 'emptyTitle')} description={t(lang, 'emptyHint')} />
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Ref</th>
                  <th className="px-3.5 py-2.5 font-medium">Clause Requirement</th>
                  <th className="px-3.5 py-2.5 font-medium">Type</th>
                  <th className="px-3.5 py-2.5 font-medium">Coverage</th>
                  <th className="px-3.5 py-2.5 font-medium">KB Match</th>
                  <th className="px-3.5 py-2.5 font-medium">Owner</th>
                  <th className="px-3.5 py-2.5 font-medium">Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((req) => (
                  <tr
                    key={req.id}
                    onClick={() => setSelectedReq(req)}
                    className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="whitespace-nowrap px-3.5 py-3 font-mono text-[12px] text-[#475569]">{req.clause_ref}</td>
                    <td className="max-w-[380px] px-3.5 py-3">
                      <div className="font-medium text-[#0F172A]">{req.text}</div>
                      <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-[#475569]">
                        {req.weight_pct !== null ? <span>Weight {req.weight_pct}%</span> : null}
                        {req.word_limit !== null ? <span>Limit {req.word_limit} words</span> : null}
                        {req.stale ? <span className="font-semibold text-[#B45309]">stale (addendum)</span> : null}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <StatusBadge
                        tone={req.type === 'mandatory' ? 'info' : req.type === 'scored' ? 'brand' : 'neutral'}
                        label={req.type}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Coverage for ${req.clause_ref}`}
                        value={req.status}
                        onChange={(e) => void updateRequirement(req, { status: e.target.value as RequirementStatus, reason: 'Inline matrix change' })}
                        className="h-8 rounded-[6px] border border-[#CBD5E1] bg-white px-2 text-[12px] text-[#0F172A]"
                      >
                        <option value="covered">covered (1.0)</option>
                        <option value="partial">partial (0.5)</option>
                        <option value="missing">missing (0.0)</option>
                        <option value="non_compliant">non_compliant (0.0)</option>
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      <div className="bp-mono text-[12px] text-[#0F172A]">
                        {req.kb_entry_ids.length > 0 ? req.kb_entry_ids.join(', ') : <span className="text-[#B45309]">none</span>}
                      </div>
                      <div className="bp-mono text-[11px] text-[#475569]">score {req.top_kb_score.toFixed(2)}</div>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-3 text-[12px] capitalize text-[#334155]">{req.owner_role}</td>
                    <td className="whitespace-nowrap px-3.5 py-3">
                      {req.human_approved ? (
                        <StatusBadge tone="success" label="Approved" />
                      ) : (
                        <span className="text-[12px] text-[#475569]">Pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Requirement Detail Drawer (Comments, Owner Assign, Override Reason, Approve) */}
      <Drawer
        open={Boolean(selectedReq)}
        onClose={() => setSelectedReq(null)}
        title={selectedReq ? `${selectedReq.clause_ref} · ${selectedReq.type}` : ''}
        subtitle={selectedReq ? `${selectedReq.id} · Version v${selectedReq.version}` : ''}
      >
        {selectedReq ? (
          <div className="space-y-5 text-[13px]">
            <div>
              <div className="mb-1 text-[12px] font-medium text-[#475569]">Clause Text</div>
              <p className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 leading-relaxed text-[#0F172A]">
                {selectedReq.text}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#475569]">Assigned Owner</label>
                <select
                  value={selectedReq.owner_role}
                  onChange={(e) => void updateRequirement(selectedReq, { owner_role: e.target.value })}
                  className="h-9 w-full rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[13px]"
                >
                  <option value="member">member</option>
                  <option value="reviewer">reviewer</option>
                  <option value="admin">admin</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#475569]">Coverage Status</label>
                <select
                  value={selectedReq.status}
                  onChange={(e) =>
                    void updateRequirement(selectedReq, {
                      status: e.target.value as RequirementStatus,
                      reason: overrideReason.trim() || 'Drawer coverage override',
                    })
                  }
                  className="h-9 w-full rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[13px]"
                >
                  <option value="covered">covered</option>
                  <option value="partial">partial</option>
                  <option value="missing">missing</option>
                  <option value="non_compliant">non_compliant</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">Override Reason (logged to feedback_log)</label>
              <input
                type="text"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="e.g., Buyer clarified trade license covers subsidiary"
                className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5 text-[13px]"
              />
            </div>

            <div className="flex items-center justify-between border-y border-[#E2E8F0] py-3">
              <div className="text-[12px] text-[#475569]">
                {selectedReq.human_approved ? (
                  <span className="inline-flex items-center gap-1 font-medium text-[#047857]">
                    <CheckCircle2 size={14} /> Approved by {selectedReq.approved_by} · {formatDhakaDateTime(selectedReq.approved_at)}
                  </span>
                ) : (
                  'Awaiting reviewer/admin approval'
                )}
              </div>
              <button
                type="button"
                onClick={() => void approveReq(selectedReq)}
                className="h-8 rounded-[6px] bg-[#0F766E] px-3 text-[12px] font-medium text-white hover:bg-[#115E59]"
              >
                Approve Requirement
              </button>
            </div>

            {/* Comments */}
            <div className="space-y-3">
              <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0F172A]">
                <MessageSquare size={14} />
                <span>Comments</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void postComment();
                  }}
                  placeholder="Add review note..."
                  className="h-9 flex-1 rounded-[6px] border border-[#CBD5E1] px-2.5 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => void postComment()}
                  className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium hover:bg-[#F1F5F9]"
                >
                  Post
                </button>
              </div>
              <div className="divide-y divide-[#E2E8F0] rounded-[6px] border border-[#E2E8F0]">
                {(detail?.comments ?? [])
                  .filter((c) => c.req_id === selectedReq.id || c.req_id === null)
                  .map((c) => (
                    <div key={c.id} className="px-3 py-2.5">
                      <div className="flex justify-between text-[11px] text-[#475569]">
                        <span className="font-semibold capitalize text-[#0F172A]">{c.author_role}</span>
                        <span className="font-mono">{formatDhakaDateTime(c.created_at)}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-[#334155]">{c.text}</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>
    </AppShell>
  );
}
