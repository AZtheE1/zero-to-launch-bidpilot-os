import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Plus } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { Modal } from '../components/ui/Overlays.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { formatDhakaDateTime } from '../shared/domain.ts';
import type { Addendum, Draft, Opportunity, OpportunityStatus, ReadinessBreakdown } from '../shared/types.ts';

const STATUS_STEPS: OpportunityStatus[] = ['draft', 'in_review', 'submitted', 'won', 'lost', 'no_bid'];

interface DetailData {
  opportunity: Opportunity;
  breakdown: ReadinessBreakdown;
  addenda: Addendum[];
  drafts: Draft[];
}

export function TrackerPage() {
  const { lang, activeOppId, refreshOpportunities, pushToast } = useApp();
  const [data, setData] = useState<DetailData | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [note, setNote] = useState('');
  const [affectedClause, setAffectedClause] = useState('');
  const [newDeadline, setNewDeadline] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch<DetailData>(`/api/opportunities/${activeOppId}`);
    setData(res);
  }, [activeOppId]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeStatus = async (next: OpportunityStatus) => {
    if (!data) return;
    const prev = data.opportunity.status;
    try {
      await apiFetch(`/api/opportunities/${activeOppId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: next }),
      });
      await Promise.all([load(), refreshOpportunities()]);
      pushToast({
        tone: 'success',
        text: `Status changed ${prev} → ${next}.`,
        undoLabel: 'Undo',
        onUndo: () => {
          void apiFetch(`/api/opportunities/${activeOppId}/status`, {
            method: 'POST',
            body: JSON.stringify({ status: prev }),
          }).then(() => Promise.all([load(), refreshOpportunities()]));
        },
      });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Status update blocked.' });
    }
  };

  const logAddendum = async () => {
    try {
      const res = await apiFetch<{ staled_drafts: number }>(`/api/opportunities/${activeOppId}/addenda`, {
        method: 'POST',
        body: JSON.stringify({
          note: note.trim(),
          affected_clause: affectedClause.trim() || null,
          new_deadline_utc: newDeadline.trim() || null,
        }),
      });
      setModalOpen(false);
      setNote('');
      setAffectedClause('');
      setNewDeadline('');
      await Promise.all([load(), refreshOpportunities()]);
      pushToast({
        tone: res.staled_drafts > 0 ? 'warn' : 'success',
        text: `Addendum logged. ${res.staled_drafts} approved draft(s) moved to stale_review.`,
      });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Failed to log addendum.' });
    }
  };

  const staleDrafts = (data?.drafts ?? []).filter((d) => d.status === 'stale_review');

  return (
    <AppShell
      breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard'), to: '/app' }, { label: t(lang, 'navTracker') }]}
      showOppBar
    >
      <div className="mx-auto max-w-[1100px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Submission Tracker &amp; Addenda</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Expired deadlines block submission (HTTP 422). Logging an addendum marks affected approved drafts as <span className="font-mono">stale_review</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
          >
            <Plus size={14} /> Log Addendum
          </button>
        </div>

        {staleDrafts.length > 0 ? (
          <div className="flex items-center gap-2.5 rounded-[8px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#B45309]">
            <AlertTriangle size={16} className="shrink-0" />
            <span>
              <strong>{staleDrafts.length} draft(s) require stale_review:</strong> {staleDrafts.map((d) => d.id).join(', ')}. Open Draft Workbench to re-verify.
            </span>
          </div>
        ) : null}

        {/* Status Stepper */}
        {data ? (
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px] font-semibold text-[#0F172A]">Lifecycle Status</div>
              <div className="flex items-center gap-1.5 text-[12px] text-[#475569]">
                <Calendar size={13} />
                <span>Deadline: {formatDhakaDateTime(data.opportunity.deadline_utc)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              {STATUS_STEPS.map((st) => {
                const active = data.opportunity.status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void changeStatus(st)}
                    className={`h-9 rounded-[6px] border text-[12px] font-medium capitalize transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
            {data.breakdown.deadline_flag === 'EXPIRED' ? (
              <p className="mt-3 text-[12px] text-[#B91C1C]">
                This opportunity deadline has expired. Clicking <strong>submitted</strong> will be rejected by the server with HTTP 422.
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Vertical Addenda Timeline */}
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <h2 className="mb-4 text-[14px] font-semibold text-[#0F172A]">Addenda Timeline</h2>
          {(data?.addenda ?? []).length === 0 ? (
            <p className="text-[13px] text-[#475569]">No addenda logged yet for {activeOppId}.</p>
          ) : (
            <ol className="relative space-y-4 border-l border-[#E2E8F0] pl-5">
              {(data?.addenda ?? []).map((a) => (
                <li key={a.id} className="relative">
                  <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0F766E]" />
                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="font-mono font-semibold text-[#0F172A]">{a.id}</span>
                    {a.affected_clause ? <StatusBadge tone="info" label={`Clause ${a.affected_clause}`} /> : null}
                    <span className="font-mono text-[#475569]">{formatDhakaDateTime(a.created_at)}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-[#334155]">{a.note}</p>
                  {a.new_deadline_utc ? (
                    <div className="mt-1 text-[12px] text-[#475569]">Updated deadline: {formatDhakaDateTime(a.new_deadline_utc)}</div>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`Log Addendum for ${activeOppId}`}>
        <div className="space-y-3 text-[13px]">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Addendum Note</label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Buyer updated clause W2 word limit and extended deadline."
              className="w-full rounded-[6px] border border-[#CBD5E1] p-2.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">Affected Clause (optional)</label>
              <input
                type="text"
                value={affectedClause}
                onChange={(e) => setAffectedClause(e.target.value)}
                placeholder="e.g., C2.1 or blank for all"
                className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">New Deadline (optional)</label>
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-[6px] border border-[#CBD5E1] px-4">
              Cancel
            </button>
            <button
              type="button"
              disabled={!note.trim()}
              onClick={() => void logAddendum()}
              className="h-9 rounded-[6px] bg-[#0F766E] px-4 font-medium text-white disabled:opacity-50"
            >
              Log Addendum
            </button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
