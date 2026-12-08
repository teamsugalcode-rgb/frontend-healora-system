'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { humanize } from '@/lib/format';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('animate-spin text-brand-600', className)} size={18} aria-hidden />;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted" role="status">
      <Spinner /> {label}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-950 sm:text-[1.7rem]">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-600">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    panel.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-brand-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          'relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold text-brand-950">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-muted hover:bg-brand-50" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  CONFIRMED: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
  CHECKED_IN: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  CANCELLED: 'bg-gray-100 text-gray-700 ring-1 ring-gray-200',
  NO_SHOW: 'bg-red-50 text-red-800 ring-1 ring-red-200',
  ACTIVE: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  INACTIVE: 'bg-gray-100 text-gray-700 ring-1 ring-gray-200',
  LOCKED: 'bg-red-50 text-red-800 ring-1 ring-red-200',
  PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  ORDERED: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  SPECIMEN_COLLECTED: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  IN_PROGRESS: 'bg-violet-50 text-violet-800 ring-1 ring-violet-200',
  RESULTED: 'bg-brand-50 text-brand-800 ring-1 ring-brand-200',
  RELEASED: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  OPEN: 'bg-sky-50 text-sky-800 ring-1 ring-sky-200',
  FINALIZED: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
  REJECTED: 'bg-gray-100 text-gray-700 ring-1 ring-gray-200',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <span className={cn('badge', STATUS_STYLES[status] ?? 'bg-brand-50 text-brand-800')}>{label ?? humanize(status)}</span>;
}

export function Pagination({
  page,
  totalPages,
  total,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  if (totalPages <= 1) return <p className="px-4 py-3 text-xs text-muted">{total} record(s)</p>;
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm">
      <span className="text-xs text-muted">
        Page {page} of {totalPages} · {total} record(s)
      </span>
      <div className="flex gap-1">
        <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          <ChevronLeft size={14} />
        </button>
        <button className="btn-outline btn-sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function StatCard({ label, value, icon, tone = 'pink' }: { label: string; value: ReactNode; icon?: ReactNode; tone?: 'pink' | 'dark' | 'white' }) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 shadow-card',
        tone === 'dark' && 'bg-gradient-to-br from-brand-700 to-brand-900 text-white',
        tone === 'pink' && 'bg-gradient-to-br from-brand-400 to-brand-600 text-white',
        tone === 'white' && 'border border-brand-100 bg-white',
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn('text-sm font-medium', tone === 'white' ? 'text-muted' : 'text-white/85')}>{label}</span>
        {icon && <span className={cn(tone === 'white' ? 'text-brand-500' : 'text-white/80')}>{icon}</span>}
      </div>
      <div className={cn('mt-2 text-3xl font-bold', tone === 'white' && 'text-brand-900')}>{value}</div>
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-base font-bold text-brand-950">{children}</h2>
      {action}
    </div>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'success'; children: ReactNode }) {
  const styles = {
    info: 'border-brand-200 bg-brand-50 text-brand-900',
    warn: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('rounded-xl border px-4 py-3 text-sm', styles[tone])}>
      {children}
    </div>
  );
}
