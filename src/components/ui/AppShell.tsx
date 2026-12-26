import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileCode2,
  FileInput,
  FileText,
  GitBranch,
  Layers,
  LayoutDashboard,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  PenSquare,
  Presentation,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { t } from '../../i18n.ts';
import { useApp } from '../../lib/appContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { CommandPalette } from './CommandPalette.tsx';
import { Modal, Popover, ToastStack } from './Overlays.tsx';
import { Breadcrumbs, GoNoGoBadge, StatusBadge, type CrumbItem } from './Primitives.tsx';
import type { Role } from '../../shared/types.ts';

interface NavEntry {
  to: string;
  labelKey: Parameters<typeof t>[1];
  icon: typeof LayoutDashboard;
}

const WORKSPACE_NAV: NavEntry[] = [
  { to: '/app', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/app/intake', labelKey: 'navIntake', icon: FileInput },
  { to: '/app/opportunities', labelKey: 'navOpportunities', icon: CheckSquare },
  { to: '/app/drafts', labelKey: 'navDrafts', icon: PenSquare },
  { to: '/app/knowledge', labelKey: 'navKnowledge', icon: BookOpen },
  { to: '/app/budget', labelKey: 'navBudget', icon: Wallet },
  { to: '/app/tracker', labelKey: 'navTracker', icon: GitBranch },
  { to: '/app/analytics', labelKey: 'navAnalytics', icon: BarChart3 },
];

const GOVERNANCE_NAV: NavEntry[] = [
  { to: '/features', labelKey: 'navFeatures', icon: Layers },
  { to: '/audit', labelKey: 'navAudit', icon: ClipboardCheck },
  { to: '/architecture', labelKey: 'navArchitecture', icon: FileCode2 },
  { to: '/security', labelKey: 'navSecurity', icon: Lock },
  { to: '/data', labelKey: 'navData', icon: Database },
  { to: '/admin', labelKey: 'navAdmin', icon: Settings },
  { to: '/presentation', labelKey: 'navPresentation', icon: Presentation },
  { to: '/pitchdeck', labelKey: 'navPitchdeck', icon: TrendingUp },
  { to: '/docs', labelKey: 'navDocs', icon: FileText },
];

const MOBILE_BAR: NavEntry[] = [
  { to: '/app', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/app/intake', labelKey: 'navIntake', icon: FileInput },
  { to: '/app/opportunities', labelKey: 'navOpportunities', icon: CheckSquare },
  { to: '/app/drafts', labelKey: 'navDrafts', icon: PenSquare },
  { to: '/audit', labelKey: 'navAudit', icon: ClipboardCheck },
];

const TOUR_STEPS = [
  { title: '1. Ingest RFP Notice', desc: 'Paste English or Bangla-English tenders at /app/intake. Bengali digits and lakh grouping normalize automatically before clause extraction.' },
  { title: '2. Score & Gate Go/No-Go', desc: 'Flip any mandatory requirement to Missing inside /app/opportunities to verify the deterministic 49-point cap and NO_BID_RISK gate.' },
  { title: '3. Draft With Grounded Citations', desc: 'Generate drafts citing strictly top-3 KB entries at /app/drafts. Forged [KB-999] IDs or word-limit overruns block approval (HTTP 422).' },
  { title: '4. Track Budgets & Addenda', desc: 'Add integer minor-unit budget items at /app/budget and log addenda at /app/tracker to see stale_review flags.' },
  { title: '5. Verify With Live Self-Tests', desc: 'Visit /audit or /features at any time to review live pass rates across routes, 7 acceptance tests, 20 golden cases, and 10 red-team probes.' },
];

export function AppShell({
  breadcrumbs,
  children,
  showOppBar = false,
}: {
  breadcrumbs: CrumbItem[];
  children: React.ReactNode;
  showOppBar?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const {
    lang,
    setLang,
    role,
    switchRole,
    setCommandOpen,
    opportunities,
    activeOppId,
    setActiveOppId,
    tourOpen,
    setTourOpen,
    aiEnabled,
    killSwitch,
  } = useApp();
  const { path, navigate } = useRouter();
  const activeOpp = opportunities.find((o) => o.id === activeOppId) ?? opportunities[0];

  const renderNavLink = (item: NavEntry) => {
    const Icon = item.icon;
    const isActive = path === item.to;
    return (
      <Link
        key={item.to}
        to={item.to}
        title={collapsed ? t(lang, item.labelKey) : undefined}
        className={`group flex h-9 items-center gap-2.5 rounded-[6px] px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
          isActive
            ? 'bg-[#F0FDFA] text-[#0F766E]'
            : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
        }`}
      >
        <Icon size={16} strokeWidth={1.75} className={`shrink-0 ${isActive ? 'text-[#0F766E]' : 'text-[#64748B] group-hover:text-[#0F172A]'}`} />
        {!collapsed ? <span className="truncate">{t(lang, item.labelKey)}</span> : null}
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#E2E8F0] bg-white transition-[width] duration-200 md:flex ${
          collapsed ? 'w-[64px]' : 'w-[240px]'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-3.5">
          <Link to="/" className="flex min-w-0 items-center gap-2 text-[#0F172A]">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#0F766E] text-white">
              <ShieldCheck size={16} strokeWidth={2} />
            </div>
            {!collapsed ? <span className="truncate text-[15px] font-semibold tracking-tight">{t(lang, 'appName')}</span> : null}
          </Link>
        </div>

        <nav className="bp-scroll flex-1 overflow-y-auto px-2.5 py-3" aria-label="Primary navigation">
          {!collapsed ? <div className="mb-1.5 px-2.5 text-[11px] font-semibold text-[#64748B]">{t(lang, 'groupWorkspace')}</div> : null}
          <div className="flex flex-col gap-0.5">{WORKSPACE_NAV.map(renderNavLink)}</div>

          <div className="my-3 border-t border-[#E2E8F0]" />
          {!collapsed ? <div className="mb-1.5 px-2.5 text-[11px] font-semibold text-[#64748B]">{t(lang, 'groupGovernance')}</div> : null}
          <div className="flex flex-col gap-0.5">{GOVERNANCE_NAV.map(renderNavLink)}</div>
        </nav>

        <div className="border-t border-[#E2E8F0] p-2.5">
          {!collapsed ? (
            <div className="flex flex-col gap-1.5 px-1.5 text-[12px] text-[#475569]">
              <div className="flex items-center justify-between">
                <span>AI Mode</span>
                <span className="font-mono text-[11px] text-[#0F172A]">
                  {killSwitch ? 'Kill Switch' : aiEnabled ? 'Gemini Live' : 'Fallback'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTourStep(0);
                  setTourOpen(true);
                }}
                className="text-left text-[12px] font-medium text-[#0F766E] hover:underline"
              >
                Open 5-step guide
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/audit')}
              title="Live Self-Tests"
              className="flex h-9 w-full items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9]"
            >
              <Activity size={16} />
            </button>
          )}
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 56px Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9] md:flex"
            >
              {collapsed ? <PanelLeftOpen size={16} strokeWidth={1.75} /> : <PanelLeftClose size={16} strokeWidth={1.75} />}
            </button>
            <Breadcrumbs items={breadcrumbs} />
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Cmd+K Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex h-8 items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-[12px] text-[#475569] hover:border-[#94A3B8] hover:text-[#0F172A]"
            >
              <Search size={13} strokeWidth={1.75} />
              <span className="hidden lg:inline">{t(lang, 'searchShortcut')}</span>
              <kbd className="hidden font-mono text-[10px] text-[#64748B] lg:inline">⌘K</kbd>
            </button>

            <span className="hidden xl:inline-flex">
              <StatusBadge tone="warn" label={t(lang, 'syntheticPill')} />
            </span>

            {/* Role switcher */}
            <Popover
              align="right"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="flex h-8 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium whitespace-nowrap text-[#0F172A] hover:bg-[#F8FAFC]"
                >
                  <span className="capitalize">{role}</span>
                  <ChevronDown size={13} className="text-[#64748B]" />
                </button>
              )}
            >
              {(close) => (
                <div className="flex flex-col gap-0.5 text-[13px]">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[#64748B]">Sandbox Role</div>
                  {(['member', 'reviewer', 'admin'] as Role[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={async () => {
                        await switchRole(r);
                        close();
                      }}
                      className={`flex items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left capitalize ${
                        role === r ? 'bg-[#F0FDFA] font-medium text-[#0F766E]' : 'text-[#334155] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <span>{r}</span>
                      {role === r ? <span className="text-[11px]">Active</span> : null}
                    </button>
                  ))}
                  <div className="my-1 border-t border-[#E2E8F0]" />
                  <Link to="/demo-user" onClick={close} className="rounded-[6px] px-2.5 py-1.5 text-[#334155] hover:bg-[#F1F5F9]">
                    Open /demo-user
                  </Link>
                  <Link to="/demo-admin" onClick={close} className="rounded-[6px] px-2.5 py-1.5 text-[#334155] hover:bg-[#F1F5F9]">
                    Open /demo-admin
                  </Link>
                </div>
              )}
            </Popover>

            {/* EN | বাংলা Toggle */}
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              aria-label="Toggle language between English and Bangla"
              className="flex h-8 items-center rounded-[6px] border border-[#CBD5E1] bg-white px-2 text-[12px] font-medium whitespace-nowrap text-[#334155] hover:bg-[#F8FAFC]"
            >
              {lang === 'en' ? 'EN | বাংলা' : 'বাংলা | EN'}
            </button>

            {/* Docs & Audit dropdown */}
            <Popover
              align="right"
              trigger={({ toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  className="hidden h-8 items-center gap-1 rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium whitespace-nowrap text-[#334155] hover:bg-[#F8FAFC] sm:flex"
                >
                  <span>{t(lang, 'docsAuditMenu')}</span>
                  <ChevronDown size={13} />
                </button>
              )}
            >
              {(close) => (
                <div className="grid max-h-[65vh] min-w-[210px] grid-cols-1 gap-0.5 overflow-y-auto text-[13px]">
                  {[...GOVERNANCE_NAV, { to: '/', labelKey: 'navHome' as const, icon: LayoutDashboard }].map((g) => (
                    <Link
                      key={g.to}
                      to={g.to}
                      onClick={close}
                      className="rounded-[6px] px-2.5 py-1.5 text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    >
                      {t(lang, g.labelKey)}
                    </Link>
                  ))}
                </div>
              )}
            </Popover>
          </div>
        </header>

        {/* Active Opportunity Context Bar (for workspace pages) */}
        {showOppBar && activeOpp ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <label htmlFor="opp-switcher" className="sr-only">
                Select active opportunity
              </label>
              <select
                id="opp-switcher"
                value={activeOpp.id}
                onChange={(e) => setActiveOppId(e.target.value)}
                className="h-8 max-w-[260px] rounded-[6px] border border-[#CBD5E1] bg-white px-2.5 text-[13px] font-medium text-[#0F172A] sm:max-w-[340px]"
              >
                {opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {o.title}
                  </option>
                ))}
              </select>
              <span className="hidden truncate text-[12px] text-[#475569] sm:inline">{activeOpp.donor}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <GoNoGoBadge value={activeOpp.go_no_go} />
              <span className="bp-mono bp-tabular text-[12px] font-semibold text-[#0F172A]">
                Readiness {activeOpp.readiness_score}/100
              </span>
              {activeOpp.breakdown.deadline_flag === 'URGENT' ? (
                <StatusBadge tone="warn" label={`URGENT · ${activeOpp.breakdown.days_remaining}d`} />
              ) : activeOpp.breakdown.deadline_flag === 'EXPIRED' ? (
                <StatusBadge tone="danger" label="EXPIRED" />
              ) : null}
              {activeOpp.has_conflict ? <StatusBadge tone="warn" label="CONFLICT" /> : null}
            </div>
          </div>
        ) : null}

        {/* Page Content */}
        <main className="bp-route-enter flex-1 px-4 pt-5 pb-24 sm:px-6 md:pb-8">{children}</main>
      </div>

      {/* Mobile 5-item bottom bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-30 grid h-14 grid-cols-5 border-t border-[#E2E8F0] bg-white md:hidden"
      >
        {MOBILE_BAR.map((m) => {
          const Icon = m.icon;
          const isActive = path === m.to;
          return (
            <Link
              key={m.to}
              to={m.to}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                isActive ? 'text-[#0F766E]' : 'text-[#475569]'
              }`}
            >
              <Icon size={17} strokeWidth={1.75} />
              <span className="truncate">{t(lang, m.labelKey).split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette />
      <ToastStack />

      {/* 5-step dismissible guided tour modal */}
      <Modal
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        title={t(lang, 'tourTitle')}
        subtitle={`Step ${tourStep + 1} of ${TOUR_STEPS.length}`}
      >
        <div className="space-y-4">
          <div className="h-1.5 w-full overflow-hidden rounded bg-[#F1F5F9]">
            <div
              className="bp-meter-fill h-full bg-[#0F766E]"
              style={{ transform: `scaleX(${(tourStep + 1) / TOUR_STEPS.length})` }}
            />
          </div>
          <h3 className="text-[16px] font-semibold text-[#0F172A]">{TOUR_STEPS[tourStep].title}</h3>
          <p className="text-[14px] leading-relaxed text-[#334155]">{TOUR_STEPS[tourStep].desc}</p>
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setTourStep((s) => Math.max(0, s - 1))}
              disabled={tourStep === 0}
              className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-4 text-[13px] font-medium text-[#334155] disabled:opacity-40"
            >
              Back
            </button>
            {tourStep < TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setTourStep((s) => s + 1)}
                className="h-9 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
              >
                {t(lang, 'tourNext')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                className="h-9 rounded-[6px] bg-[#0F766E] px-4 text-[13px] font-medium text-white hover:bg-[#115E59]"
              >
                {t(lang, 'tourDone')}
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
