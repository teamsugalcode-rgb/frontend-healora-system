'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Activity, ListOrdered, Stethoscope } from 'lucide-react';
import toast from 'react-hot-toast';
import { EmptyState, Loading, PageHeader, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { age, clinicToday, doctorName, formatLongDate, formatTime, fullName, humanize } from '@/lib/format';
import { useDoctors } from '@/lib/queries';
import { cn } from '@/lib/utils';
import type { Appointment } from '@/types';

/** The doctor's daily queue of checked-in patients (FR-4.5). */
export default function QueuePage() {
  const { user } = useRequireRole(['DOCTOR', 'NURSE', 'RECEPTIONIST']);
  const router = useRouter();
  const { data: doctors } = useDoctors();
  const isDoctor = user?.role === 'DOCTOR';
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(clinicToday());

  useEffect(() => {
    if (!isDoctor && !doctorId && doctors?.length) setDoctorId(doctors[0].id);
  }, [doctors, doctorId, isDoctor]);

  const { data, isLoading } = useQuery({
    queryKey: ['queue', isDoctor ? 'me' : doctorId, date],
    enabled: isDoctor || !!doctorId,
    queryFn: async () => (await api.get<{ date: string; items: Appointment[] }>('/appointments/queue', { params: { doctorId: isDoctor ? undefined : doctorId, date } })).data,
    refetchInterval: 30_000,
  });

  const open = async (a: Appointment) => {
    try {
      const { data: visit } = await api.post<{ id: string }>(`/appointments/${a.id}/visit`);
      router.push(`/visits/${visit.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const waiting = data?.items.filter((a) => a.status === 'CHECKED_IN') ?? [];

  return (
    <>
      <PageHeader
        title="Daily queue"
        description={`${formatLongDate(`${date}T04:00:00Z`)} · ${waiting.length} waiting`}
        actions={
          <div className="flex flex-wrap gap-2">
            {!isDoctor && (
              <select className="input w-64" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} aria-label="Doctor">
                {doctors?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {doctorName(d)} — {d.specialty}
                  </option>
                ))}
              </select>
            )}
            <input type="date" className="input w-44" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
          </div>
        }
      />
      {isLoading ? (
        <Loading />
      ) : !data?.items.length ? (
        <div className="card">
          <EmptyState icon={<ListOrdered size={22} />} title="No appointments on this day." />
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((a) => {
            const checkedIn = a.status === 'CHECKED_IN';
            const vitals = a.visit?._count?.vitals ?? 0;
            return (
              <div key={a.id} className={cn('card flex flex-col gap-3 p-4 sm:flex-row sm:items-center', checkedIn && 'border-brand-300 ring-1 ring-brand-200')}>
                <div
                  className={cn(
                    'flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl font-bold',
                    checkedIn ? 'bg-gradient-to-br from-brand-500 to-brand-700 text-white' : 'bg-brand-50 text-brand-800',
                  )}
                >
                  {a.queueNumber ? (
                    <>
                      <span className="text-[10px] font-medium opacity-80">NO.</span>
                      <span className="text-xl leading-none">{a.queueNumber}</span>
                    </>
                  ) : (
                    <span className="text-xs">{formatTime(a.startAt)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{fullName(a.patient)}</span>
                    <StatusBadge status={a.status} />
                    {checkedIn && (
                      <span className={cn('badge', vitals ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200')}>
                        <Activity size={12} /> {vitals ? 'Vitals taken' : 'Vitals needed'}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted">
                    {a.patient.patientCode} · {age(a.patient.birthDate)} y/o {a.patient.sex === 'FEMALE' ? 'F' : 'M'} · {formatTime(a.startAt)} ·{' '}
                    {humanize(a.type)}
                  </p>
                  <p className="text-sm">{a.reason}</p>
                </div>
                {(checkedIn || a.visit) && user?.role !== 'RECEPTIONIST' && (
                  <button className={isDoctor ? 'btn-primary' : 'btn-secondary'} onClick={() => open(a)}>
                    {isDoctor ? (
                      <>
                        <Stethoscope size={16} /> {a.visit ? 'Open consultation' : 'Start consultation'}
                      </>
                    ) : (
                      <>
                        <Activity size={16} /> Record vitals
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
