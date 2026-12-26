import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, FileText, Globe, Play, Search, Shield } from 'lucide-react';
import { useApp } from '../../lib/appContext.tsx';
import { useRouter } from '../../lib/router.tsx';

interface CmdItem {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: typeof FileText;
  action: () => void;
}

const ROUTE_ENTRIES = [
  { label: 'Overview (Landing)', path: '/' },
  { label: 'Workspace Dashboard', path: '/app' },
  { label: 'RFP Intake Workbench', path: '/app/intake' },
  { label: 'Compliance Matrix', path: '/app/opportunities' },
  { label: 'Draft Workbench', path: '/app/drafts' },
  { label: 'Capability KB & Memory', path: '/app/knowledge' },
  { label: 'Budget Ledger', path: '/app/budget' },
  { label: 'Submission Tracker & Addenda', path: '/app/tracker' },
  { label: 'Outcome Analytics', path: '/app/analytics' },
  { label: 'Feature Claims (F1-F10)', path: '/features' },
  { label: 'Demo User (Reviewer)', path: '/demo-user' },
  { label: 'Demo Admin', path: '/demo-admin' },
  { label: 'Admin Console', path: '/admin' },
  { label: 'Data & Sovereignty', path: '/data' },
  { label: 'Security Controls', path: '/security' },
  { label: 'Architecture & Prompt Registry', path: '/architecture' },
  { label: 'Presentation (10 Slides)', path: '/presentation' },
  { label: 'Pitch Deck (10 Slides)', path: '/pitchdeck' },
  { label: 'Live Self-Tests (/audit)', path: '/audit' },
  { label: 'Docs & User Guide', path: '/docs' },
];

export function CommandPalette() {
  const { commandOpen, setCommandOpen, opportunities, kbEntries, setActiveOppId, lang, setLang, switchRole, role } = useApp();
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setSelected(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  const items = useMemo<CmdItem[]>(() => {
    const out: CmdItem[] = [];
    out.push(
      { id: 'act-intake', group: 'Quick Actions', label: 'New RFP Intake', hint: '/app/intake', icon: Play, action: () => navigate('/app/intake') },
      { id: 'act-audit', group: 'Quick Actions', label: 'Run Live Self-Tests', hint: '/audit', icon: Shield, action: () => navigate('/audit') },
      { id: 'act-lang', group: 'Quick Actions', label: lang === 'en' ? 'Switch Language to বাংলা' : 'Switch Language to English', hint: 'EN | বাংলা', icon: Globe, action: () => setLang(lang === 'en' ? 'bn' : 'en') },
      { id: 'act-role', group: 'Quick Actions', label: role === 'admin' ? 'Switch Role to Reviewer' : 'Switch Role to Admin', hint: 'Session', icon: Shield, action: () => void switchRole(role === 'admin' ? 'reviewer' : 'admin') },
    );
    for (const o of opportunities) {
      out.push({
        id: `opp-${o.id}`,
        group: 'Opportunities',
        label: `${o.id} · ${o.title}`,
        hint: o.go_no_go,
        icon: FileText,
        action: () => {
          setActiveOppId(o.id);
          navigate('/app/opportunities');
        },
      });
    }
    for (const k of kbEntries) {
      out.push({
        id: `kb-${k.id}`,
        group: 'Capability KB',
        label: `${k.id} · ${k.title}`,
        hint: k.category,
        icon: BookOpen,
        action: () => navigate('/app/knowledge'),
      });
    }
    for (const r of ROUTE_ENTRIES) {
      out.push({
        id: `rt-${r.path}`,
        group: 'Routes',
        label: r.label,
        hint: r.path,
        icon: ArrowRight,
        action: () => navigate(r.path),
      });
    }
    return out;
  }, [opportunities, kbEntries, lang, role, navigate, setActiveOppId, setLang, switchRole]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items.filter((it) => `${it.label} ${it.hint} ${it.group}`.toLowerCase().includes(q)).slice(0, 16);
  }, [items, query]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div className="fixed inset-0 bg-[#0F172A]/30" onClick={() => setCommandOpen(false)} />
      <div className="bp-modal-panel relative z-10 w-full max-w-xl overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white shadow-[var(--bp-shadow-overlay)]">
        <div className="flex items-center gap-2.5 border-b border-[#E2E8F0] px-4 py-3">
          <Search size={16} className="shrink-0 text-[#475569]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandOpen(false);
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelected((s) => Math.min(filtered.length - 1, s + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelected((s) => Math.max(0, s - 1));
              }
              if (e.key === 'Enter' && filtered[selected]) {
                e.preventDefault();
                filtered[selected].action();
                setCommandOpen(false);
              }
            }}
            placeholder="Search routes, OPP-01..06, KB-01..10, or actions..."
            className="w-full bg-transparent text-[14px] text-[#0F172A] placeholder:text-[#64748B] focus:outline-none"
          />
          <kbd className="rounded border border-[#CBD5E1] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[11px] text-[#475569]">ESC</kbd>
        </div>
        <div className="bp-scroll max-h-[360px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-[#475569]">No commands matched "{query}".</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selected;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelected(idx)}
                  onClick={() => {
                    item.action();
                    setCommandOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-left text-[13px] transition-colors ${
                    active ? 'bg-[#F0FDFA] text-[#0F766E]' : 'text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon size={14} strokeWidth={1.75} className="shrink-0 opacity-75" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[#475569]">{item.hint}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
