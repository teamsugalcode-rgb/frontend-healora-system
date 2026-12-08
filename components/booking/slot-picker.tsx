'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { addDays, clinicToday, dayNumber, formatLongDate, monthShort, weekdayShort } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { DayAvailability, Slot } from '@/types';

const WINDOW = 14;

/** Date strip + time-slot grid built from the doctor's schedule (FR-3.2). */
export function SlotPicker({
  doctorId,
  value,
  onChange,
}: {
  doctorId: string;
  value: Slot | null;
  onChange: (slot: Slot | null) => void;
}) {
  const t = useT();
  const [from, setFrom] = useState(clinicToday());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['availability', doctorId, from],
    queryFn: async () => (await api.get<DayAvailability[]>(`/doctors/${doctorId}/availability`, { params: { from, days: WINDOW } })).data,
  });

  useEffect(() => {
    if (!data || (selectedDate && data.some((d) => d.date === selectedDate))) return;
    const first = data.find((d) => d.slots.some((s) => s.available));
    setSelectedDate(first?.date ?? data[0]?.date ?? null);
  }, [data, selectedDate]);

  // Refresh every minute so taken slots disappear while the patient decides.
  useEffect(() => {
    const id = window.setInterval(() => void refetch(), 60_000);
    return () => window.clearInterval(id);
  }, [refetch]);

  const day = useMemo(() => data?.find((d) => d.date === selectedDate), [data, selectedDate]);
  const canGoBack = from > clinicToday();

  return (
    <div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn-outline btn-sm"
          disabled={!canGoBack}
          onClick={() => setFrom(addDays(from, -WINDOW) < clinicToday() ? clinicToday() : addDays(from, -WINDOW))}
          aria-label="Earlier dates"
        >
          <ChevronLeft size={14} />
        </button>
        <div className="flex flex-1 gap-2 overflow-x-auto pb-1" role="listbox" aria-label="Choose a date">
          {isLoading && <span className="text-sm text-muted">Loading dates…</span>}
          {data?.map((d) => {
            const open = d.slots.filter((s) => s.available).length;
            const active = d.date === selectedDate;
            return (
              <button
                key={d.date}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setSelectedDate(d.date);
                  onChange(null);
                }}
                className={cn(
                  'flex min-w-[4.2rem] flex-col items-center rounded-2xl border px-2 py-2 text-xs transition-colors',
                  active ? 'border-brand-700 bg-brand-700 text-white' : open ? 'border-brand-200 bg-white hover:bg-brand-50' : 'border-brand-50 bg-brand-50/50 text-muted',
                )}
              >
                <span className="font-medium">{weekdayShort(d.date)}</span>
                <span className="text-lg font-bold leading-tight">{dayNumber(d.date)}</span>
                <span className={cn(active ? 'text-white/80' : 'text-muted')}>{monthShort(d.date)}</span>
                <span className={cn('mt-0.5 text-[10px]', active ? 'text-white/90' : open ? 'text-brand-700' : 'text-muted')}>
                  {d.blocked ? 'Unavailable' : !d.working ? 'No clinic' : `${open} open`}
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="btn-outline btn-sm" onClick={() => setFrom(addDays(from, WINDOW))} aria-label="Later dates">
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="mt-5">
        {isLoading ? (
          <Loading />
        ) : day ? (
          <>
            <p className="mb-3 text-sm font-semibold text-brand-900">{formatLongDate(`${day.date}T04:00:00Z`)}</p>
            {day.blocked ? (
              <p className="text-sm text-muted">The doctor is unavailable on this date{day.blockedReason ? ` (${day.blockedReason})` : ''}.</p>
            ) : day.slots.length === 0 ? (
              <p className="text-sm text-muted">{t('book.noSlots')}</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6" role="listbox" aria-label="Choose a time">
                {day.slots.map((s) => {
                  const active = value?.startAt === s.startAt;
                  return (
                    <button
                      key={s.startAt}
                      type="button"
                      role="option"
                      aria-selected={active}
                      disabled={!s.available}
                      onClick={() => onChange(s)}
                      className={cn(
                        'rounded-xl border px-2 py-2 text-sm font-semibold transition-colors',
                        active && 'border-brand-700 bg-brand-700 text-white',
                        !active && s.available && 'border-brand-200 bg-white text-brand-800 hover:bg-brand-50',
                        !s.available && 'cursor-not-allowed border-transparent bg-gray-100 text-gray-400 line-through',
                      )}
                    >
                      {formatSlot(s.time)}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export function formatSlot(time: string) {
  const [h, m] = time.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}
