import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  Inbox,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { formatMinorCompact, formatMinorMoney } from '../../shared/domain.ts';
import type { CurrencyCode } from '../../shared/types.ts';
import { Link } from '../../lib/router.tsx';

export type BadgeTone = 'neutral' | 'brand' | 'info' | 'warn' | 'danger' | 'success';

const TONE_STYLES: Record<BadgeTone, { bg: string; text: string; border: string; icon: React.ReactNode }> = {
  neutral: { bg: 'bg-[#F1F5F9]', text: 'text-[#334155]', border: 'border-[#E2E8F0]', icon: <Circle size={10} strokeWidth={2.2} /> },
  brand: { bg: 'bg-[#F0FDFA]', text: 'text-[#0F766E]', border: 'border-[#99F6E4]', icon: <CheckCircle2 size={12} strokeWidth={2} /> },
  info: { bg: 'bg-[#EEF2FF]', text: 'text-[#3730A3]', border: 'border-[#C7D2FE]', icon: <Clock size={12} strokeWidth={2} /> },
  warn: { bg: 'bg-[#FFFBEB]', text: 'text-[#B45309]', border: 'border-[#FDE68A]', icon: <AlertTriangle size={12} strokeWidth={2} /> },
  danger: { bg: 'bg-[#FEF2F2]', text: 'text-[#B91C1C]', border: 'border-[#FECACA]', icon: <XCircle size={12} strokeWidth={2} /> },
  success: { bg: 'bg-[#ECFDF5]', text: 'text-[#047857]', border: 'border-[#A7F3D0]', icon: <CheckCircle2 size={12} strokeWidth={2} /> },
};

/** Status badge always pairs icon/dot + explicit text + soft tint (never hue-only). */
export function StatusBadge({
  tone = 'neutral',
  label,
  className = '',
  icon,
}: {
  tone?: BadgeTone;
  label: string;
  className?: string;
  icon?: React.ReactNode;
}) {
  const s = TONE_STYLES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[12px] font-medium whitespace-nowrap shrink-0 ${s.bg} ${s.text} ${s.border} ${className}`}
    >
      <span className="shrink-0" aria-hidden="true">
        {icon ?? s.icon}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function GoNoGoBadge({ value }: { value: 'GO' | 'REVIEW' | 'NO_BID_RISK' }) {
  if (value === 'GO') return <StatusBadge tone="success" label="GO" />;
  if (value === 'REVIEW') return <StatusBadge tone="warn" label="REVIEW" />;
  return <StatusBadge tone="danger" label="NO_BID_RISK" icon={<ShieldAlert size={12} strokeWidth={2} />} />;
}

export function MoneyText({
  minor,
  currency,
  compact = false,
  className = '',
}: {
  minor: number | null | undefined;
  currency: CurrencyCode | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  const formatted = compact ? formatMinorCompact(minor, currency) : formatMinorMoney(minor, currency);
  return <span className={`bp-mono bp-tabular whitespace-nowrap ${className}`}>{formatted}</span>;
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`bp-skeleton ${className}`} aria-hidden="true" />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[8px] border border-[#E2E8F0] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#F1F5F9] text-[#475569]">
        <Inbox size={18} strokeWidth={1.75} />
      </div>
      <h3 className="text-[15px] font-semibold text-[#0F172A]">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] text-[#475569]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export interface CrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: CrumbItem[] }) {
  const [open, setOpen] = useState(false);
  const collapseMiddle = items.length > 2;
  const middle = collapseMiddle ? items.slice(1, -1) : [];

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px] text-[#475569]">
      {/* Desktop full trail */}
      <ol className="hidden min-w-0 items-center gap-1.5 sm:flex">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
              {idx > 0 ? <ChevronRight size={14} strokeWidth={1.75} className="shrink-0 text-[#94A3B8]" /> : null}
              {item.to && !isLast ? (
                <Link to={item.to} className="truncate whitespace-nowrap hover:text-[#0F172A]">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined} className={`truncate whitespace-nowrap ${isLast ? 'font-medium text-[#0F172A]' : ''}`}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Mobile collapsed trail */}
      <div className="relative flex min-w-0 items-center gap-1 sm:hidden">
        {items[0] ? (
          <Link to={items[0].to ?? '/'} className="truncate whitespace-nowrap hover:text-[#0F172A]">
            {items[0].label}
          </Link>
        ) : null}
        {collapseMiddle ? (
          <>
            <ChevronRight size={13} className="shrink-0 text-[#94A3B8]" />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label="Show intermediate breadcrumbs"
              className="rounded px-1.5 py-0.5 text-[12px] font-medium hover:bg-[#F1F5F9]"
            >
              ...
            </button>
            {open ? (
              <div className="absolute top-full left-0 z-40 mt-1 min-w-[160px] rounded-[8px] border border-[#E2E8F0] bg-white p-1.5 shadow-[var(--bp-shadow-overlay)]">
                {middle.map((m) => (
                  <Link
                    key={m.label}
                    to={m.to ?? '#'}
                    onClick={() => setOpen(false)}
                    className="block rounded-[6px] px-2.5 py-1.5 text-[13px] text-[#334155] hover:bg-[#F1F5F9]"
                  >
                    {m.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
        {items.length > 1 ? (
          <>
            <ChevronRight size={13} className="shrink-0 text-[#94A3B8]" />
            <span aria-current="page" className="truncate font-medium text-[#0F172A]">
              {items[items.length - 1].label}
            </span>
          </>
        ) : null}
      </div>
    </nav>
  );
}
