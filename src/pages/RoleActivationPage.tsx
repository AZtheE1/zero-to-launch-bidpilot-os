import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';
import { useApp } from '../lib/appContext.tsx';
import { Link } from '../lib/router.tsx';
import type { Role } from '../shared/types.ts';

export function RoleActivationPage({ targetRole }: { targetRole: Role }) {
  const { switchRole, role } = useApp();
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    void (async () => {
      await switchRole(targetRole, false);
      setActivated(true);
    })();
  }, [targetRole, switchRole]);

  const isAdmin = targetRole === 'admin';
  const permissions = isAdmin
    ? [
        'All member & reviewer actions (ingest, draft, edit, approve, delete opp, log addenda)',
        'Toggle AI Kill Switch to test deterministic Zero-AI fallback mode',
        'Reset demo store to fresh synthetic seed dataset',
        'Inspect AI Runs payload drawer, Feedback Log, Error Log, and full Audit trail',
      ]
    : [
        'Ingest English & Bangla-English RFPs, extract clauses, create opportunities',
        'Edit coverage statuses, assign owners, post comments, and approve requirements/drafts',
        'Add/edit Capability KB entries and Confirmed Team Memory notes',
        'Log addenda and advance submission status (blocked on expired deadlines)',
      ];

  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: isAdmin ? 'Demo Admin' : 'Demo User' }]}>
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#F0FDFA] text-[#0F766E]">
              {isAdmin ? <ShieldCheck size={20} /> : <UserCheck size={20} />}
            </div>
            <div>
              <h1 className="text-[20px] font-semibold text-[#0F172A]">
                {isAdmin ? 'Admin Sandbox Activated' : 'Reviewer Sandbox Activated'}
              </h1>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#475569]">
                <StatusBadge tone="success" label={`Active role: ${role}`} />
                {activated ? <span>HttpOnly session cookie updated</span> : null}
              </div>
            </div>
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-[#334155]">
            No passwords or sign-in walls are used in BidPilot OS. Your browser session cookie now carries the <strong>{targetRole}</strong> role, enforced server-side on every API mutation.
          </p>

          <ul className="mt-4 space-y-2 border-y border-[#E2E8F0] py-4 text-[13px] text-[#334155]">
            {permissions.map((p) => (
              <li key={p} className="flex items-start gap-2">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#047857]" />
                <span>{p}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/app"
              className="inline-flex h-10 items-center gap-2 rounded-[6px] bg-[#0F766E] px-5 text-[13px] font-medium text-white hover:bg-[#115E59]"
            >
              <span>Open Workspace (/app)</span>
              <ArrowRight size={14} />
            </Link>
            <Link to={isAdmin ? '/admin' : '/app/opportunities'} className="text-[13px] font-medium text-[#0F766E] hover:underline">
              {isAdmin ? 'Open Admin Console →' : 'Open Compliance Matrix →'}
            </Link>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
