import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../../lib/appContext.tsx';

function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [locked]);
}

function useEscKey(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClass = 'max-w-[500px]',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  widthClass?: string;
}) {
  useScrollLock(open);
  useEscKey(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[#0F172A]/25 transition-opacity" onClick={onClose} />
      <div className={`bp-drawer-panel relative z-10 flex h-full w-full ${widthClass} flex-col border-l border-[#E2E8F0] bg-white shadow-[var(--bp-shadow-overlay)]`}>
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-semibold text-[#0F172A]">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[12px] text-[#475569]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>
        <div className="bp-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  useScrollLock(open);
  useEscKey(open, onClose);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0 bg-[#0F172A]/30" onClick={onClose} />
      <div className={`bp-modal-panel relative z-10 flex max-h-[90vh] w-full ${maxWidthClass} flex-col rounded-[12px] border border-[#E2E8F0] bg-white shadow-[var(--bp-shadow-overlay)]`}>
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[13px] text-[#475569]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[#475569] hover:bg-[#F1F5F9]"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>
        <div className="bp-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
      <p className="text-[14px] leading-relaxed text-[#334155]">{description}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-[6px] border border-[#CBD5E1] bg-white px-4 text-[13px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onClose();
            } finally {
              setBusy(false);
            }
          }}
          className={`h-9 rounded-[6px] px-4 text-[13px] font-medium text-white disabled:opacity-60 ${
            destructive ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-[#0F766E] hover:bg-[#115E59]'
          }`}
        >
          {busy ? 'Working...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Popover({
  trigger,
  children,
  align = 'left',
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      {trigger({ open, toggle: () => setOpen((v) => !v) })}
      {open ? (
        <div
          className={`absolute top-full z-40 mt-1.5 min-w-[220px] rounded-[8px] border border-[#E2E8F0] bg-white p-2 shadow-[var(--bp-shadow-overlay)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-16 z-50 flex w-full max-w-[360px] flex-col gap-2 sm:bottom-4"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const icon =
          toast.tone === 'success' ? (
            <CheckCircle2 size={15} className="text-[#047857]" />
          ) : toast.tone === 'danger' ? (
            <AlertCircle size={15} className="text-[#B91C1C]" />
          ) : toast.tone === 'warn' ? (
            <AlertCircle size={15} className="text-[#B45309]" />
          ) : (
            <Info size={15} className="text-[#3730A3]" />
          );
        const barColor =
          toast.tone === 'success'
            ? 'bg-[#047857]'
            : toast.tone === 'danger'
              ? 'bg-[#B91C1C]'
              : toast.tone === 'warn'
                ? 'bg-[#B45309]'
                : 'bg-[#0F766E]';
        return (
          <div
            key={toast.id}
            className="bp-toast pointer-events-auto relative overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 shadow-[var(--bp-shadow-overlay)]"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">{icon}</span>
              <div className="min-w-0 flex-1 text-[13px] text-[#0F172A]">
                <p className="leading-snug">{toast.text}</p>
                {toast.onUndo ? (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onUndo?.();
                      dismissToast(toast.id);
                    }}
                    className="mt-1 text-[12px] font-semibold text-[#0F766E] hover:underline"
                  >
                    {toast.undoLabel ?? 'Undo'}
                  </button>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="shrink-0 text-[#475569] hover:text-[#0F172A]"
              >
                <X size={14} />
              </button>
            </div>
            <div className={`bp-toast-bar absolute right-0 bottom-0 left-0 h-[2px] ${barColor}`} />
          </div>
        );
      })}
    </div>
  );
}
