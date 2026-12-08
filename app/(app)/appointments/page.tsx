'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, CalendarX2, Check, LogIn, Search, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { CancelModal, RescheduleModal } from '@/components/booking/appointment-actions';
import { StaffBookingModal } from '@/components/booking/staff-booking-modal';
import { useDebounced } from '@/components/patient-search';
import { EmptyState, Loading, PageHeader, Pagination, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { clinicToday, doctorName, formatDateOnly, formatTime, fullName, humanize } from '@/lib/format';
import { useDoctors } from '@/lib/queries';
import type { Appointment, AppointmentStatus, Page } from '@/types';

const STATUSES: AppointmentStatus[] = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

function AppointmentsDesk() {
  const { user } = useRequireRole(['RECEPTIONIST', 'DOCTOR', 'NURSE', 'ADMIN']);
  const params = useSearchParams();
  const qc = useQueryClient();
  const { data: doctors } = useDoctors();
  const [date, setDate] = useState(params.get('date') ?? (params.get('status') ? '' : clinicToday()));
  const [doctorId, setDoctorId] = useState(params.get('doctorId') ?? '');
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [booking, setBooking] = useState(params.get('new') === '1');
  const [rescheduling, setRescheduling] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const q = useDebounced(search);
  const isReception = user?.role === 'RECEPTIONIST';

  useEffect(() => setPage(1), [date, doctorId, status, q]);

  const { data, isLoading } = useQuery({
    queryKey: ['appointments', 'desk', date, doctorId, status, q, page],
    queryFn: async () =>
      (
        await api.get<Page<Appointment>>('/appointments', {
          params: { date: date || undefined, doctorId: doctorId || undefined, status: status || undefined, search: q || undefined, page, pageSize: 25 },
        })
      ).data,
    refetchInterval: 60_000,
  });

  const act = async (a: Appointment, action: 'confirm' | 'check-in' | 'no-show', msg: string) => {
    try {
      await api.patch(`/appointments/${a.id}/${action}`);
      toast.success(msg);
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const today = clinicToday();
  const isToday = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(iso)) === today;

  return (
    <>
      <PageHeader
        title="Appointments"
        description="Confirm bookings, check patients in when they arrive, and manage changes."
        actions={
          isReception && (
            <button className="btn-primary" onClick={() => setBooking(true)}>
              <CalendarPlus size={16} /> Book for a patient
            </button>
          )
        }
      />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label" htmlFor="f-date">Date</label>
          <div className="flex gap-1">
            <input id="f-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            {date && (
              <button className="btn-ghost btn-sm" onClick={() => setDate('')} title="All dates">
                All
              </button>
            )}
          </div>
        </div>
        {user?.role !== 'DOCTOR' && (
          <div>
            <label className="label" htmlFor="f-doc">Doctor</label>
            <select id="f-doc" className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              <option value="">All doctors</option>
              {doctors?.map((d) => (
                <option key={d.id} value={d.id}>
                  {doctorName(d)}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="label" htmlFor="f-status">Status</label>
          <select id="f-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-search">Search</label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="f-search" className="input pl-9" placeholder="Patient or reference" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.items.length ? (
          <EmptyState title="No appointments match these filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => {
                  const open = a.status === 'PENDING' || a.status === 'CONFIRMED';
                  const past = new Date(a.startAt).getTime() < Date.now();
                  return (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">
                        <div className="font-semibold">{formatTime(a.startAt)}</div>
                        <div className="text-xs text-muted">{new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' }).format(new Date(a.startAt))}</div>
                      </td>
                      <td>
                        <Link href={`/patients/${a.patient.id}`} className="font-semibold text-brand-800 hover:underline">
                          {fullName(a.patient)}
                        </Link>
                        <div className="text-xs text-muted">
                          {a.patient.patientCode} · {formatDateOnly(a.patient.birthDate)} · {a.patient.mobile}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        {doctorName(a.doctor)}
                        <div className="text-xs text-muted">{a.doctor.specialty}</div>
                      </td>
                      <td className="max-w-[16rem]">
                        <div className="line-clamp-2">{a.reason}</div>
                        <div className="text-xs text-muted">
                          {humanize(a.type)} · {humanize(a.source)} · {a.referenceNo}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={a.status} />
                        {a.queueNumber && <div className="mt-1 text-xs font-semibold text-brand-700">Queue #{a.queueNumber}</div>}
                      </td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1">
                          {isReception && a.status === 'PENDING' && (
                            <button className="btn-secondary btn-sm" onClick={() => act(a, 'confirm', 'Confirmed')}>
                              <Check size={13} /> Confirm
                            </button>
                          )}
                          {isReception && open && isToday(a.startAt) && (
                            <button className="btn-primary btn-sm" onClick={() => act(a, 'check-in', 'Checked in')}>
                              <LogIn size={13} /> Check in
                            </button>
                          )}
                          {(isReception || user?.role === 'DOCTOR') && open && past && (
                            <button className="btn-outline btn-sm" onClick={() => act(a, 'no-show', 'Marked as no-show')}>
                              <UserX size={13} /> No-show
                            </button>
                          )}
                          {isReception && open && !past && (
                            <button className="btn-outline btn-sm" onClick={() => setRescheduling(a)}>
                              Reschedule
                            </button>
                          )}
                          {(isReception || user?.role === 'DOCTOR') && open && (
                            <button className="btn-danger btn-sm" onClick={() => setCancelling(a)} aria-label="Cancel appointment">
                              <CalendarX2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />}
      </div>

      {isReception && <StaffBookingModal open={booking} onClose={() => setBooking(false)} />}
      <RescheduleModal appointment={rescheduling} onClose={() => setRescheduling(null)} />
      <CancelModal appointment={cancelling} onClose={() => setCancelling(null)} />
    </>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense>
      <AppointmentsDesk />
    </Suspense>
  );
}
