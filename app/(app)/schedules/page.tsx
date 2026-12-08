'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Loading, Notice, PageHeader, SectionTitle, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { clinicToday, DAY_NAMES, doctorName, formatDateOnly } from '@/lib/format';
import { useDoctors } from '@/lib/queries';

interface ScheduleDay {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  breakStart: string | null;
  breakEnd: string | null;
  isActive: boolean;
}
interface BlockedDate {
  id: string;
  date: string;
  reason: string | null;
}
interface ScheduleResponse {
  days: ScheduleDay[];
  blockedDates: BlockedDate[];
}

const blankDay = (dayOfWeek: number): ScheduleDay => ({
  dayOfWeek,
  startTime: '08:00',
  endTime: '17:00',
  slotMinutes: 30,
  breakStart: '12:00',
  breakEnd: '13:00',
  isActive: false,
});

export default function SchedulesPage() {
  const { user } = useRequireRole(['DOCTOR', 'RECEPTIONIST', 'ADMIN']);
  const { data: doctors } = useDoctors();
  const [doctorId, setDoctorId] = useState('');

  useEffect(() => {
    if (user?.role === 'DOCTOR' && user.doctorId) setDoctorId(user.doctorId);
    else if (!doctorId && doctors?.length) setDoctorId(doctors[0].id);
  }, [user, doctors, doctorId]);

  return (
    <>
      <PageHeader
        title={user?.role === 'DOCTOR' ? 'My schedule' : 'Doctor schedules'}
        description="Set weekly clinic hours and block days off. Patients booked on a blocked day are asked to reschedule."
        actions={
          user?.role !== 'DOCTOR' &&
          doctors && (
            <select className="input w-auto min-w-[16rem]" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} aria-label="Doctor">
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {doctorName(d)} · {d.specialty}
                </option>
              ))}
            </select>
          )
        }
      />
      {doctorId ? <ScheduleEditor key={doctorId} doctorId={doctorId} /> : <Loading />}
    </>
  );
}

function ScheduleEditor({ doctorId }: { doctorId: string }) {
  const qc = useQueryClient();
  const queryKey = ['schedule', doctorId];
  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get<ScheduleResponse>(`/doctors/${doctorId}/schedule`)).data,
  });
  const [days, setDays] = useState<ScheduleDay[]>([]);
  const [saving, setSaving] = useState(false);
  const [blockDate, setBlockDate] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [blocking, setBlocking] = useState(false);

  useEffect(() => {
    if (!data) return;
    setDays(
      Array.from({ length: 7 }, (_, i) => {
        const d = data.days.find((x) => x.dayOfWeek === i);
        return d
          ? { dayOfWeek: i, startTime: d.startTime, endTime: d.endTime, slotMinutes: d.slotMinutes, breakStart: d.breakStart, breakEnd: d.breakEnd, isActive: d.isActive }
          : blankDay(i);
      }),
    );
  }, [data]);

  if (isLoading) return <Loading />;
  if (error || !data) return <Notice tone="error">{errorMessage(error)}</Notice>;

  const update = (i: number, patch: Partial<ScheduleDay>) => setDays((ds) => ds.map((d) => (d.dayOfWeek === i ? { ...d, ...patch } : d)));

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/doctors/${doctorId}/schedule`, {
        days: days.map((d) => ({ ...d, breakStart: d.breakStart || null, breakEnd: d.breakEnd || null })),
      });
      toast.success('Schedule saved');
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['availability'] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const block = async (e: React.FormEvent) => {
    e.preventDefault();
    setBlocking(true);
    try {
      const { data: res } = await api.post<{ affectedAppointments: { id: string; startAt: string; patient: { firstName: string; lastName: string } }[] }>(
        `/doctors/${doctorId}/blocked-dates`,
        { date: blockDate, reason: blockReason || undefined },
      );
      const n = res.affectedAppointments.length;
      toast.success(n ? `Date blocked. ${n} patient(s) were asked to reschedule.` : 'Date blocked');
      setBlockDate('');
      setBlockReason('');
      void qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBlocking(false);
    }
  };

  const unblock = async (b: BlockedDate) => {
    try {
      await api.delete(`/doctors/${doctorId}/blocked-dates/${b.id}`);
      toast.success('Date unblocked');
      void qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <section className="card-pad">
        <SectionTitle
          action={
            <button className="btn-primary btn-sm" onClick={save} disabled={saving}>
              {saving ? <Spinner className="text-white" /> : <Save size={14} />} Save schedule
            </button>
          }
        >
          Weekly hours
        </SectionTitle>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Start</th>
                <th>End</th>
                <th>Slot (min)</th>
                <th>Break start</th>
                <th>Break end</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.dayOfWeek} className={d.isActive ? '' : 'opacity-60'}>
                  <td>
                    <label className="flex items-center gap-2 font-medium">
                      <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={d.isActive} onChange={(e) => update(d.dayOfWeek, { isActive: e.target.checked })} />
                      {DAY_NAMES[d.dayOfWeek]}
                    </label>
                  </td>
                  <td>
                    <input type="time" className="input py-1.5" value={d.startTime} disabled={!d.isActive} onChange={(e) => update(d.dayOfWeek, { startTime: e.target.value })} aria-label={`${DAY_NAMES[d.dayOfWeek]} start`} />
                  </td>
                  <td>
                    <input type="time" className="input py-1.5" value={d.endTime} disabled={!d.isActive} onChange={(e) => update(d.dayOfWeek, { endTime: e.target.value })} aria-label={`${DAY_NAMES[d.dayOfWeek]} end`} />
                  </td>
                  <td>
                    <select className="input py-1.5" value={d.slotMinutes} disabled={!d.isActive} onChange={(e) => update(d.dayOfWeek, { slotMinutes: Number(e.target.value) })} aria-label={`${DAY_NAMES[d.dayOfWeek]} slot length`}>
                      {[10, 15, 20, 30, 45, 60].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input type="time" className="input py-1.5" value={d.breakStart ?? ''} disabled={!d.isActive} onChange={(e) => update(d.dayOfWeek, { breakStart: e.target.value || null })} aria-label={`${DAY_NAMES[d.dayOfWeek]} break start`} />
                  </td>
                  <td>
                    <input type="time" className="input py-1.5" value={d.breakEnd ?? ''} disabled={!d.isActive} onChange={(e) => update(d.dayOfWeek, { breakEnd: e.target.value || null })} aria-label={`${DAY_NAMES[d.dayOfWeek]} break end`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint mt-3">Changes apply to new bookings. Existing appointments stay as they are.</p>
      </section>

      <section className="card-pad">
        <SectionTitle>Days off</SectionTitle>
        <form onSubmit={block} className="space-y-3">
          <div>
            <label className="label" htmlFor="block-date">Date</label>
            <input id="block-date" type="date" className="input" min={clinicToday()} required value={blockDate} onChange={(e) => setBlockDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="block-reason">Reason (optional)</label>
            <input id="block-reason" className="input" placeholder="Leave, conference, holiday" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} />
          </div>
          <button className="btn-pink w-full" disabled={blocking || !blockDate}>
            {blocking ? <Spinner className="text-white" /> : <CalendarOff size={15} />} Block date
          </button>
        </form>
        <ul className="mt-5 divide-y divide-brand-50">
          {data.blockedDates.length === 0 && <li className="py-2 text-sm text-muted">No upcoming days off.</li>}
          {data.blockedDates.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span>
                <span className="font-semibold">{formatDateOnly(b.date)}</span>
                {b.reason && <span className="block text-xs text-muted">{b.reason}</span>}
              </span>
              <button className="btn-ghost btn-sm text-red-700" onClick={() => unblock(b)} aria-label={`Unblock ${formatDateOnly(b.date)}`}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
