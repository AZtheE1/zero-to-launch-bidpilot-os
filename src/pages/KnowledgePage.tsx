import { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { ConfirmDialog, Modal } from '../components/ui/Overlays.tsx';
import { EmptyState, StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { formatDhakaDate } from '../shared/domain.ts';
import type { KnowledgeEntry, MemoryScope, TeamMemory } from '../shared/types.ts';

export function KnowledgePage() {
  const { lang, kbEntries, refreshKnowledge, refreshOpportunities, pushToast } = useApp();
  const [tab, setTab] = useState<'kb' | 'memory'>('kb');
  const [tagFilter, setTagFilter] = useState('all');
  const [memory, setMemory] = useState<TeamMemory[]>([]);
  const [kbModalOpen, setKbModalOpen] = useState(false);
  const [editingKb, setEditingKb] = useState<KnowledgeEntry | null>(null);
  const [kbForm, setKbForm] = useState({ title: '', category: 'Engineering', summary: '', proof_metric: '', tags: '' });
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'kb' | 'memory'; id: string; title: string } | null>(null);

  const [memModalOpen, setMemModalOpen] = useState(false);
  const [editingMem, setEditingMem] = useState<TeamMemory | null>(null);
  const [memForm, setMemForm] = useState<{ scope: MemoryScope; preference_note: string }>({ scope: 'tone', preference_note: '' });

  const loadMemory = async () => {
    const res = await apiFetch<{ memory: TeamMemory[] }>('/api/memory');
    setMemory(res.memory);
  };

  useEffect(() => {
    void loadMemory();
  }, []);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    for (const k of kbEntries) k.tags.forEach((tg) => s.add(tg));
    return ['all', ...Array.from(s).sort().slice(0, 14)];
  }, [kbEntries]);

  const filteredKb = useMemo(
    () => (tagFilter === 'all' ? kbEntries : kbEntries.filter((k) => k.tags.includes(tagFilter))),
    [kbEntries, tagFilter],
  );

  const openAddKb = () => {
    setEditingKb(null);
    setKbForm({ title: '', category: 'Engineering', summary: '', proof_metric: '', tags: '' });
    setKbModalOpen(true);
  };

  const openEditKb = (k: KnowledgeEntry) => {
    setEditingKb(k);
    setKbForm({
      title: k.title,
      category: k.category,
      summary: k.summary,
      proof_metric: k.proof_metric,
      tags: k.tags.join(', '),
    });
    setKbModalOpen(true);
  };

  const saveKb = async () => {
    const payload = {
      title: kbForm.title.trim(),
      category: kbForm.category.trim(),
      summary: kbForm.summary.trim(),
      proof_metric: kbForm.proof_metric.trim(),
      tags: kbForm.tags
        .split(',')
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
    };
    try {
      if (editingKb) {
        const res = await apiFetch<{ entry: KnowledgeEntry; rescored_requirements: number }>(`/api/knowledge/${editingKb.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast({ tone: 'success', text: `Updated ${res.entry.id} v${res.entry.version}; re-scored ${res.rescored_requirements} open reqs.` });
      } else {
        const res = await apiFetch<{ entry: KnowledgeEntry; rescored_requirements: number }>('/api/knowledge', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast({ tone: 'success', text: `Added ${res.entry.id}; re-scored ${res.rescored_requirements} open reqs.` });
      }
      setKbModalOpen(false);
      await Promise.all([refreshKnowledge(), refreshOpportunities()]);
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Save failed.' });
    }
  };

  const saveMemory = async () => {
    try {
      if (editingMem) {
        const res = await apiFetch<{ memory: TeamMemory }>(`/api/memory/${editingMem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(memForm),
        });
        pushToast({ tone: 'success', text: `Updated ${res.memory.id} v${res.memory.version}.` });
      } else {
        const res = await apiFetch<{ memory: TeamMemory }>('/api/memory', {
          method: 'POST',
          body: JSON.stringify(memForm),
        });
        pushToast({ tone: 'success', text: `Confirmed org memory ${res.memory.id}.` });
      }
      setMemModalOpen(false);
      await loadMemory();
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Save failed.' });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'kb') {
        await apiFetch(`/api/knowledge/${deleteTarget.id}`, { method: 'DELETE' });
        await Promise.all([refreshKnowledge(), refreshOpportunities()]);
      } else {
        await apiFetch(`/api/memory/${deleteTarget.id}`, { method: 'DELETE' });
        await loadMemory();
      }
      pushToast({ tone: 'success', text: `Deleted ${deleteTarget.id}.` });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  };

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard'), to: '/app' }, { label: t(lang, 'navKnowledge') }]}>
      <div className="mx-auto max-w-[1280px] space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Capability KB &amp; Team Memory</h1>
            <p className="mt-0.5 text-[13px] text-[#475569]">
              Adding or editing any capability record increments its version and automatically re-scores all open requirements via MatchAgent.
            </p>
          </div>
          {tab === 'kb' ? (
            <button
              type="button"
              onClick={openAddKb}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
            >
              <Plus size={14} /> Add Capability
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEditingMem(null);
                setMemForm({ scope: 'tone', preference_note: '' });
                setMemModalOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
            >
              <Plus size={14} /> Add Memory Note
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 rounded-[6px] border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 w-fit">
          <button
            type="button"
            onClick={() => setTab('kb')}
            className={`h-8 rounded-[5px] px-4 text-[13px] font-medium ${tab === 'kb' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'}`}
          >
            Capability KB ({kbEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('memory')}
            className={`h-8 rounded-[5px] px-4 text-[13px] font-medium ${tab === 'memory' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'}`}
          >
            Confirmed Team Memory ({memory.length})
          </button>
        </div>

        {tab === 'kb' ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {allTags.map((tg) => (
                <button
                  key={tg}
                  type="button"
                  onClick={() => setTagFilter(tg)}
                  className={`h-7 rounded-[6px] border px-2.5 text-[12px] font-medium ${
                    tagFilter === tg ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {tg}
                </button>
              ))}
            </div>

            {filteredKb.length === 0 ? (
              <EmptyState title="No capabilities match this tag" description="Clear the filter or create a new KB entry." />
            ) : (
              <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white">
                <div className="divide-y divide-[#E2E8F0]">
                  {filteredKb.map((k) => (
                    <div key={k.id} className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-start hover:bg-[#F8FAFC]">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[12px] font-semibold text-[#0F766E]">{k.id}</span>
                          <h3 className="text-[14px] font-semibold text-[#0F172A]">{k.title}</h3>
                          <span className="font-mono text-[11px] text-[#475569]">v{k.version}</span>
                          <span className="text-[12px] text-[#475569]">· {k.category}</span>
                        </div>
                        <p className="text-[13px] text-[#334155]">{k.summary}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#475569]">
                          <span>{k.proof_metric}</span>
                          <span>· Tags: {k.tags.join(', ')}</span>
                          <span>· Updated {formatDhakaDate(k.updated_at)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditKb(k)}
                          className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] text-[#334155] hover:bg-[#F1F5F9]"
                        >
                          <Edit2 size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'kb', id: k.id, title: k.title })}
                          aria-label={`Delete ${k.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white">
            <div className="divide-y divide-[#E2E8F0]">
              {memory.map((m) => (
                <div key={m.id} className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-start">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-semibold text-[#0F766E]">{m.id}</span>
                      <StatusBadge tone={m.scope === 'banned_claim' ? 'danger' : m.scope === 'disclaimer' ? 'warn' : 'info'} label={m.scope} />
                      <span className="font-mono text-[11px] text-[#475569]">v{m.version} · confirmed by {m.confirmed_by}</span>
                    </div>
                    <p className="text-[13px] text-[#334155]">{m.preference_note}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMem(m);
                        setMemForm({ scope: m.scope, preference_note: m.preference_note });
                        setMemModalOpen(true);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] text-[#334155]"
                    >
                      <Edit2 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'memory', id: m.id, title: m.scope })}
                      aria-label={`Delete ${m.id}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#FECACA] bg-white text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit KB Modal */}
      <Modal open={kbModalOpen} onClose={() => setKbModalOpen(false)} title={editingKb ? `Edit ${editingKb.id}` : 'Add Capability Entry'}>
        <div className="space-y-3 text-[13px]">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Title</label>
            <input
              type="text"
              value={kbForm.title}
              onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Category</label>
            <input
              type="text"
              value={kbForm.category}
              onChange={(e) => setKbForm({ ...kbForm, category: e.target.value })}
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Summary</label>
            <textarea
              rows={3}
              value={kbForm.summary}
              onChange={(e) => setKbForm({ ...kbForm, summary: e.target.value })}
              className="w-full rounded-[6px] border border-[#CBD5E1] p-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Proof Metric (mark synthetic if example)</label>
            <input
              type="text"
              value={kbForm.proof_metric}
              onChange={(e) => setKbForm({ ...kbForm, proof_metric: e.target.value })}
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Tags (comma-separated)</label>
            <input
              type="text"
              value={kbForm.tags}
              onChange={(e) => setKbForm({ ...kbForm, tags: e.target.value })}
              placeholder="react, cloud, bangla, security"
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setKbModalOpen(false)} className="h-9 rounded-[6px] border border-[#CBD5E1] px-4">
              Cancel
            </button>
            <button type="button" onClick={() => void saveKb()} className="h-9 rounded-[6px] bg-[#0F766E] px-4 font-medium text-white">
              Save &amp; Rescore
            </button>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Team Memory Modal */}
      <Modal open={memModalOpen} onClose={() => setMemModalOpen(false)} title={editingMem ? `Edit ${editingMem.id}` : 'Confirm Team Memory Note'}>
        <div className="space-y-3 text-[13px]">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Scope</label>
            <select
              value={memForm.scope}
              onChange={(e) => setMemForm({ ...memForm, scope: e.target.value as MemoryScope })}
              className="h-9 w-full rounded-[6px] border border-[#CBD5E1] bg-white px-2.5"
            >
              <option value="tone">tone</option>
              <option value="disclaimer">disclaimer</option>
              <option value="banned_claim">banned_claim</option>
              <option value="structure">structure</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[#475569]">Confirmed Preference Note</label>
            <textarea
              rows={3}
              value={memForm.preference_note}
              onChange={(e) => setMemForm({ ...memForm, preference_note: e.target.value })}
              className="w-full rounded-[6px] border border-[#CBD5E1] p-2.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMemModalOpen(false)} className="h-9 rounded-[6px] border border-[#CBD5E1] px-4">
              Cancel
            </button>
            <button type="button" onClick={() => void saveMemory()} className="h-9 rounded-[6px] bg-[#0F766E] px-4 font-medium text-white">
              Confirm &amp; Save
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.id ?? ''}?`}
        description={`This removes "${deleteTarget?.title ?? ''}" and logs the action. ${deleteTarget?.kind === 'kb' ? 'Open requirements will be re-scored immediately.' : ''}`}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
