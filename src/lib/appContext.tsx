import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n.ts';
import type {
  AuditReport,
  KnowledgeEntry,
  Opportunity,
  Organization,
  ReadinessBreakdown,
  Role,
} from '../shared/types.ts';
import { apiFetch } from './api.ts';

export interface EnrichedOpportunity extends Opportunity {
  breakdown: ReadinessBreakdown;
  req_count: number;
  mandatory_count: number;
  mandatory_approved: number;
  stale_draft_count: number;
  addenda_count: number;
}

export interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'warn' | 'danger';
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface AppContextValue {
  role: Role;
  aiEnabled: boolean;
  killSwitch: boolean;
  organization: Organization | null;
  opportunities: EnrichedOpportunity[];
  kbEntries: KnowledgeEntry[];
  activeOppId: string;
  setActiveOppId: (id: string) => void;
  lang: Lang;
  setLang: (lang: Lang) => void;
  loading: boolean;
  triageSeconds: number;
  resetTriageTimer: () => void;
  refreshSession: () => Promise<void>;
  refreshOpportunities: () => Promise<void>;
  refreshKnowledge: () => Promise<void>;
  switchRole: (next: Role, silent?: boolean) => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  tourOpen: boolean;
  setTourOpen: (open: boolean) => void;
  latestAudit: AuditReport | null;
  refreshAudit: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<Role>('reviewer');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [killSwitch, setKillSwitch] = useState(false);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [opportunities, setOpportunities] = useState<EnrichedOpportunity[]>([]);
  const [kbEntries, setKbEntries] = useState<KnowledgeEntry[]>([]);
  const [activeOppId, setActiveOppId] = useState<string>('OPP-01');
  const [lang, setLangState] = useState<Lang>('en');
  const [loading, setLoading] = useState(true);
  const [triageSeconds, setTriageSeconds] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [latestAudit, setLatestAudit] = useState<AuditReport | null>(null);
  const timerPausedRef = useRef<Set<string>>(new Set());

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
    timerPausedRef.current.delete(id);
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        if (!timerPausedRef.current.has(id)) {
          setToasts((prev) => prev.filter((x) => x.id !== id));
        }
      }, 4200);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    const data = await apiFetch<{
      role: Role;
      ai_enabled: boolean;
      kill_switch: boolean;
      organization: Organization;
    }>('/api/session');
    setRole(data.role);
    setAiEnabled(data.ai_enabled);
    setKillSwitch(data.kill_switch);
    setOrganization(data.organization);
  }, []);

  const refreshOpportunities = useCallback(async () => {
    const data = await apiFetch<{ opportunities: EnrichedOpportunity[]; organization: Organization }>('/api/opportunities');
    setOpportunities(data.opportunities);
    setOrganization(data.organization);
    setActiveOppId((cur) => (data.opportunities.some((o) => o.id === cur) ? cur : data.opportunities[0]?.id ?? 'OPP-01'));
  }, []);

  const refreshKnowledge = useCallback(async () => {
    const data = await apiFetch<{ entries: KnowledgeEntry[] }>('/api/knowledge');
    setKbEntries(data.entries);
  }, []);

  const refreshAudit = useCallback(async () => {
    const data = await apiFetch<{ report: AuditReport | null }>('/api/audit/latest');
    setLatestAudit(data.report);
  }, []);

  const switchRole = useCallback(
    async (next: Role, silent: boolean = false) => {
      const res = await apiFetch<{ role: Role }>('/api/session/role', {
        method: 'POST',
        body: JSON.stringify({ role: next }),
      });
      setRole(res.role);
      if (!silent) {
        pushToast({ tone: 'info', text: `Active role switched to ${res.role}.` });
      }
    },
    [pushToast],
  );

  useEffect(() => {
    document.documentElement.lang = 'en';
    void (async () => {
      try {
        await Promise.all([refreshSession(), refreshOpportunities(), refreshKnowledge(), refreshAudit()]);
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshSession, refreshOpportunities, refreshKnowledge, refreshAudit]);

  // Ephemeral working-memory triage timer
  useEffect(() => {
    const id = window.setInterval(() => {
      setTriageSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Global Cmd+K / Ctrl+K listener
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const resetTriageTimer = useCallback(() => setTriageSeconds(0), []);

  return (
    <AppContext.Provider
      value={{
        role,
        aiEnabled,
        killSwitch,
        organization,
        opportunities,
        kbEntries,
        activeOppId,
        setActiveOppId,
        lang,
        setLang,
        loading,
        triageSeconds,
        resetTriageTimer,
        refreshSession,
        refreshOpportunities,
        refreshKnowledge,
        switchRole,
        toasts,
        pushToast,
        dismissToast,
        commandOpen,
        setCommandOpen,
        tourOpen,
        setTourOpen,
        latestAudit,
        refreshAudit,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
