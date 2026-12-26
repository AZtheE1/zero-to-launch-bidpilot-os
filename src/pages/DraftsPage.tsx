import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { extractInlineCitations, wordCount } from '../shared/domain.ts';
import type { ComplianceIssue, Draft, KnowledgeEntry, Requirement } from '../shared/types.ts';

interface OppPayload {
  requirements: Requirement[];
  drafts: Draft[];
}

export function DraftsPage() {
  const { lang, activeOppId, kbEntries, pushToast } = useApp();
  const [reqs, setReqs] = useState<Requirement[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selectedReqId, setSelectedReqId] = useState<string>('');
  const [editorText, setEditorText] = useState('');
  const [issues, setIssues] = useState<ComplianceIssue[]>([]);
  const [generating, setGenerating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [approving, setApproving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch<OppPayload>(`/api/opportunities/${activeOppId}`);
    setReqs(res.requirements);
    setDrafts(res.drafts);
    const first = res.requirements.find((r) => res.drafts.some((d) => d.req_id === r.id)) ?? res.requirements[0];
    setSelectedReqId((cur) => (res.requirements.some((r) => r.id === cur) ? cur : first?.id ?? ''));
  }, [activeOppId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeReq = reqs.find((r) => r.id === selectedReqId) ?? null;
  const activeDraft = drafts.find((d) => d.req_id === selectedReqId) ?? null;

  useEffect(() => {
    if (activeDraft) {
      setEditorText(activeDraft.text);
      setIssues(activeDraft.gate_issues ?? []);
    } else {
      setEditorText('');
      setIssues([]);
    }
  }, [activeDraft?.id, selectedReqId]);

  const matchedKb: KnowledgeEntry[] = (activeReq?.kb_entry_ids ?? [])
    .map((id) => kbEntries.find((k) => k.id === id))
    .filter((k): k is KnowledgeEntry => Boolean(k));

  const liveWords = wordCount(editorText);
  const wordLimit = activeReq?.word_limit ?? null;
  const wordRatio = wordLimit && wordLimit > 0 ? liveWords / wordLimit : 0;
  const inlineCitations = extractInlineCitations(editorText);

  const handleGenerate = async () => {
    if (!activeReq) return;
    setGenerating(true);
    try {
      const res = await apiFetch<{
        draft: Draft;
        compliance: { issues: ComplianceIssue[] };
        warnings: string[];
      }>('/api/drafts/generate', {
        method: 'POST',
        body: JSON.stringify({ req_id: activeReq.id }),
      });
      setDrafts((prev) => {
        const exists = prev.some((d) => d.id === res.draft.id);
        return exists ? prev.map((d) => (d.id === res.draft.id ? res.draft : d)) : [...prev, res.draft];
      });
      setEditorText(res.draft.text);
      setIssues(res.compliance.issues);
      pushToast({
        tone: 'success',
        text: `Generated ${res.draft.source === 'ai' ? 'AI' : 'Fallback'} draft (${res.draft.word_count} words).`,
      });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Generation failed.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCheck = async () => {
    if (!activeDraft) return;
    setChecking(true);
    try {
      const res = await apiFetch<{ draft: Draft; blocked: boolean; issues: ComplianceIssue[] }>(
        `/api/drafts/${activeDraft.id}/check`,
        {
          method: 'POST',
          body: JSON.stringify({ text: editorText }),
        },
      );
      setDrafts((prev) => prev.map((d) => (d.id === res.draft.id ? res.draft : d)));
      setIssues(res.issues);
      if (res.blocked) {
        pushToast({ tone: 'danger', text: `Compliance blocked: ${res.issues.map((i) => i.code).join(', ')}` });
      } else {
        pushToast({ tone: 'success', text: 'Compliance checks passed. Draft ready for approval.' });
      }
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Check failed.' });
    } finally {
      setChecking(false);
    }
  };

  const handleApprove = async () => {
    if (!activeDraft) return;
    setApproving(true);
    try {
      // Save latest editor text first before approval attempt
      await apiFetch(`/api/drafts/${activeDraft.id}/check`, {
        method: 'POST',
        body: JSON.stringify({ text: editorText }),
      });
      const res = await apiFetch<{ draft: Draft }>(`/api/drafts/${activeDraft.id}/approve`, { method: 'POST' });
      setDrafts((prev) => prev.map((d) => (d.id === res.draft.id ? res.draft : d)));
      setIssues([]);
      pushToast({ tone: 'success', text: `Draft ${res.draft.id} approved.` });
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.body.issues)) {
        setIssues(err.body.issues as ComplianceIssue[]);
      }
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Approval blocked.' });
    } finally {
      setApproving(false);
    }
  };

  return (
    <AppShell
      breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard'), to: '/app' }, { label: t(lang, 'navDrafts') }]}
      showOppBar
    >
      <div className="mx-auto max-w-[1380px] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Draft Workbench</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Cited prose editor backed strictly by top-3 retrieved Capability KB entries. Forged IDs like <span className="font-mono">[KB-999]</span> block approval (HTTP 422).
            </p>
          </div>
        </div>

        {/* 3-col IDE workbench */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Requirement Rail */}
          <div className="rounded-[8px] border border-[#E2E8F0] bg-white lg:col-span-3">
            <div className="border-b border-[#E2E8F0] px-3.5 py-2.5 text-[12px] font-semibold text-[#475569]">
              Clauses ({reqs.length})
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {reqs.map((r) => {
                const d = drafts.find((x) => x.req_id === r.id);
                const selected = r.id === selectedReqId;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedReqId(r.id)}
                    className={`block w-full px-3.5 py-2.5 text-left transition-colors ${
                      selected ? 'bg-[#F0FDFA]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#0F172A]">{r.clause_ref}</span>
                      {d ? (
                        <StatusBadge
                          tone={d.status === 'approved' ? 'success' : d.status === 'stale_review' ? 'warn' : 'info'}
                          label={d.status}
                        />
                      ) : (
                        <span className="text-[11px] text-[#64748B]">No draft</span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] text-[#334155]">{r.text}</p>
                    {r.word_limit ? (
                      <div className="bp-mono mt-1 text-[11px] text-[#475569]">max {r.word_limit} words</div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center: Prose Editor */}
          <div className="flex flex-col gap-3 rounded-[8px] border border-[#E2E8F0] bg-white p-4 lg:col-span-6">
            {activeReq ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                  <div>
                    <div className="font-mono text-[12px] font-semibold text-[#0F766E]">{activeReq.clause_ref}</div>
                    <div className="text-[14px] font-medium text-[#0F172A]">{activeReq.text}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeDraft ? (
                      <>
                        <StatusBadge tone={activeDraft.source === 'ai' ? 'info' : 'warn'} label={activeDraft.source === 'ai' ? 'AI' : 'Fallback'} />
                        <span className="bp-mono text-[12px] text-[#475569]">conf {Math.round(activeDraft.confidence * 100)}%</span>
                      </>
                    ) : null}
                  </div>
                </div>

                {activeDraft?.status === 'stale_review' ? (
                  <div className="flex items-center gap-2 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[12px] text-[#B45309]">
                    <AlertTriangle size={14} />
                    <span>Addendum flagged this draft as <strong>stale_review</strong>. Re-verify text and citations before approval.</span>
                  </div>
                ) : null}

                <textarea
                  rows={10}
                  value={editorText}
                  onChange={(e) => setEditorText(e.target.value)}
                  placeholder="Click Generate Draft to synthesize a cited response from top-3 Capability KB entries..."
                  className="bp-scroll w-full rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-[14px] leading-relaxed text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />

                {/* Live word count bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="bp-mono bp-tabular font-medium text-[#0F172A]">
                      {liveWords} {wordLimit ? `/ ${wordLimit} words` : 'words'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {inlineCitations.map((cid) => {
                        const valid = (activeReq.kb_entry_ids ?? []).includes(cid);
                        return (
                          <span
                            key={cid}
                            className={`font-mono text-[11px] font-medium ${valid ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}
                          >
                            [{cid}]
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  {wordLimit ? (
                    <div className="h-1.5 w-full overflow-hidden rounded bg-[#F1F5F9]">
                      <div
                        className={`bp-meter-fill h-full ${
                          wordRatio > 1 ? 'bg-[#B91C1C]' : wordRatio >= 0.9 ? 'bg-[#B45309]' : 'bg-[#047857]'
                        }`}
                        style={{ transform: `scaleX(${Math.min(1, wordRatio)})` }}
                      />
                    </div>
                  ) : null}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGenerate}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[#0F766E] bg-[#F0FDFA] px-3.5 text-[13px] font-medium text-[#0F766E] hover:bg-[#CCFBF1] disabled:opacity-50"
                  >
                    <Sparkles size={14} />
                    <span>{generating ? 'Generating...' : t(lang, 'generateDraft')}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!activeDraft || checking}
                      onClick={handleCheck}
                      className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-3.5 text-[13px] font-medium text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50"
                    >
                      {checking ? 'Checking...' : t(lang, 'checkCompliance')}
                    </button>
                    <button
                      type="button"
                      disabled={!activeDraft || approving}
                      onClick={handleApprove}
                      className="h-9 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59] disabled:opacity-50"
                    >
                      {approving ? 'Approving...' : t(lang, 'approveBtn')}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-[13px] text-[#475569]">Select a requirement on the left.</div>
            )}
          </div>

          {/* Right: Sticky Evidence & Gate Inspector */}
          <div className="space-y-4 lg:col-span-3">
            <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5">
              <div className="mb-2 text-[12px] font-semibold text-[#0F172A]">Compliance Gates</div>
              {issues.length === 0 ? (
                <div className="flex items-center gap-2 text-[12px] text-[#047857]">
                  <CheckCircle2 size={14} />
                  <span>{activeDraft ? 'No blocking gate issues.' : 'Generate or select a draft.'}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  {issues.map((iss, idx) => (
                    <div key={`${iss.code}-${idx}`} className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[12px] text-[#B91C1C]">
                      <div className="flex items-center gap-1.5 font-mono font-semibold">
                        <ShieldAlert size={13} />
                        <span>{iss.code}</span>
                      </div>
                      <p className="mt-1">{iss.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5">
              <div className="mb-2 text-[12px] font-semibold text-[#0F172A]">Retrieved Top-3 KB Evidence</div>
              {matchedKb.length === 0 ? (
                <p className="text-[12px] text-[#B45309]">Not in knowledge base (below 0.15 score threshold).</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {matchedKb.map((k) => (
                    <div key={k.id} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#0F766E]">{k.id}</span>
                        <button
                          type="button"
                          onClick={() => setEditorText((prev) => `${prev.trim()} [${k.id}]`.trim())}
                          className="text-[11px] font-medium text-[#0F766E] hover:underline"
                        >
                          Insert citation
                        </button>
                      </div>
                      <div className="mt-0.5 text-[12px] font-medium text-[#0F172A]">{k.title}</div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">{k.summary}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
