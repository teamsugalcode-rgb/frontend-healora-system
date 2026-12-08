'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CalendarPlus, CalendarX2, Clock, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { CancelModal, RescheduleModal } from '@/components/booking/appointment-actions';
import { EmptyState, Loading, PageHeader, Pagination, StatusBadge } from '@/components/ui';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatLongDate, formatTime } from '@/lib/format';
import { useT, type TKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Appointment, Page } from '@/types';

/** Upcoming and past appointments with status (FR-3.7); reschedule/cancel before the cutoff (FR-3.5). */
export default function MyAppointmentsPage() {
  useRequireRole(['PATIENT']);
  const t = useT();
  const [scope, setScope] = useState<'upcoming' | 'past'>('upcoming');
  const [page, setPage] = useState(1);
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);

  const { data: cutoff } = useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => (await api.get<{ booking: { cancellationCutoffHours: number } }>('/settings/public')).data,
  });
  const cutoffHours = cutoff?.booking.cancellationCutoffHours ?? 4;

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', 'mine', scope, page],
    queryFn: async () => (await api.get<Page<Appointment>>('/appointments', { params: { scope, page, pageSize: 10 } })).data,
  });

  const canChange = (a: Appointment) =>
    (a.status === 'PENDING' || a.status === 'CONFIRMED') && new Date(a.startAt).getTime() - Date.now() >= cutoffHours * 3_600_000;

  return (
    <>
      <PageHeader
        title={t('nav.myAppointments')}
        description={`You can reschedule or cancel online up to ${cutoffHours} hours before your appointment.`}
        actions={
          <Link href="/portal/book" className="btn-primary">
            <CalendarPlus size={16} /> {t('nav.book')}
          </Link>
        }
      />
      <div className="mb-4 inline-flex rounded-full bg-brand-100 p-1" role="tablist">
        {(['upcoming', 'past'] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={scope === s}
            onClick={() => {
              setScope(s);
              setPage(1);
            }}
            className={cn('rounded-full px-5 py-1.5 text-sm font-semibold', scope === s ? 'bg-white text-brand-800 shadow-sm' : 'text-brand-800/70')}
          >
            {t(`portal.${s}` as TKey)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loading />
      ) : !data?.items.length ? (
        <div className="card">
          <EmptyState icon={<CalendarDays size={22} />} title={scope === 'upcoming' ? t('portal.noUpcoming') : 'No past appointments.'}>
            <Link href="/portal/book" className="link">
              {t('nav.book')}
            </Link>
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((a) => (
            <article key={a.id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white">
                <span className="text-xs font-medium">{new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short' }).format(new Date(a.startAt))}</span>
                <span className="text-2xl font-bold leading-none">{new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', day: 'numeric' }).format(new Date(a.startAt))}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold">{doctorName(a.doctor)}</h2>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-sm text-brand-700">{a.doctor.specialty}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <Clock size={14} /> {formatLongDate(a.startAt)}, {formatTime(a.startAt)} · Ref {a.referenceNo}
                </p>
                {a.cancelReason && <p className="mt-1 text-xs text-muted">Reason: {a.cancelReason}</p>}
              </div>
              {scope === 'upcoming' && (
                <div className="flex flex-wrap gap-2">
                  {a.status === 'CONFIRMED' && (
                    <button
                      className="btn-ghost btn-sm"
                      onClick={() => downloadFile(`/appointments/${a.id}/ics`, `${a.referenceNo}.ics`).catch((e) => toast.error(errorMessage(e)))}
                    >
                      <Download size={14} /> {t('portal.addToCalendar')}
                    </button>
                  )}
                  {canChange(a) ? (
                    <>
                      <button className="btn-outline btn-sm" onClick={() => setRescheduling(a)}>
                        {t('portal.reschedule')}
                      </button>
                      <button className="btn-danger btn-sm" onClick={() => setCancelling(a)}>
                        <CalendarX2 size={14} /> {t('common.cancel')}
                      </button>
                    </>
                  ) : (
                    (a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                      <span className="text-xs text-muted">Call the clinic to change this appointment.</span>
                    )
                  )}
                </div>
              )}
            </article>
          ))}
          <div className="card">
            <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
          </div>
        </div>
      )}
      <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} />
      <CancelModal appointment={cancelling} onClose={() => setCancelling(null)} />
    </>
  );
}
