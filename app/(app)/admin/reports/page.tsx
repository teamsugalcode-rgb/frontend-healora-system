'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Download, FileText, FlaskConical, UserPlus, Users } from 'lucide-react';
import { Loading, Notice, PageHeader, SectionTitle, StatCard } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { addDays, clinicToday, formatDateOnly, peso } from '@/lib/format';
import { tablePdf } from '@/lib/pdf';
import { useClinic } from '@/lib/queries';
import { downloadCsv } from '@/lib/utils';

interface Summary {
  from: string;
  to: string;
  totals: {
    appointments: number;
    completed: number;
    cancelled: number;
    noShows: number;
    noShowRate: number;
    uniquePatientsSeen: number;
    newPatients: number;
    walkIns: number;
    labResultsReleased: number;
    avgLabTurnaroundHours: number;
    consultationRevenue: number;
  };
  daily: ({ date: string; total: number } & Record<string, number | string>)[];
  labTurnaround: { test: string; count: number; avgHours: number }[];
  byDoctor: { doctorId: string; name: string; specialty: string; total: number; completed: number; noShows: number; cancelled: number }[];
}

const n = (v: unknown) => (typeof v === 'number' ? v : 0);

export default function ReportsPage() {
  useRequireRole(['ADMIN']);
  const today = clinicToday();
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const { data: clinic } = useClinic();
  const { data, isLoading, error } = useQuery({
    queryKey: ['reports', from, to],
    queryFn: async () => (await api.get<Summary>('/reports/summary', { params: { from, to } })).data,
  });

  const rows = (s: Summary) => ({
    totals: [
      ['Appointments', s.totals.appointments],
      ['Completed', s.totals.completed],
      ['Cancelled', s.totals.cancelled],
      ['No-shows', s.totals.noShows],
      ['No-show rate (%)', s.totals.noShowRate],
      ['Unique patients seen', s.totals.uniquePatientsSeen],
      ['New patients', s.totals.newPatients],
      ['Walk-ins', s.totals.walkIns],
      ['Lab results released', s.totals.labResultsReleased],
      ['Avg. lab turnaround (hours)', s.totals.avgLabTurnaroundHours],
      ['Consultation revenue (PHP)', s.totals.consultationRevenue],
    ] as (string | number)[][],
    daily: s.daily.map((d) => [d.date, d.total, n(d.COMPLETED), n(d.CANCELLED), n(d.NO_SHOW)]),
    doctors: s.byDoctor.map((d) => [d.name, d.specialty, d.total, d.completed, d.noShows, d.cancelled]),
    lab: s.labTurnaround.map((l) => [l.test, l.count, l.avgHours]),
  });

  const exportCsv = () => {
    if (!data) return;
    const r = rows(data);
    downloadCsv(`healora-report-${data.from}-to-${data.to}.csv`, [
      ['Healora report', `${data.from} to ${data.to}`],
      [],
      ['Metric', 'Value'],
      ...r.totals,
      [],
      ['Date', 'Appointments', 'Completed', 'Cancelled', 'No-shows'],
      ...r.daily,
      [],
      ['Doctor', 'Specialty', 'Appointments', 'Completed', 'No-shows', 'Cancelled'],
      ...r.doctors,
      [],
      ['Lab test', 'Released', 'Avg. turnaround (hours)'],
      ...r.lab,
    ]);
  };

  const exportPdf = () => {
    if (!data || !clinic) return;
    const r = rows(data);
    void tablePdf(
      'Clinic report',
      `${formatDateOnly(data.from)} to ${formatDateOnly(data.to)}`,
      [
        { heading: 'Summary', head: ['Metric', 'Value'], rows: r.totals },
        { heading: 'By doctor', head: ['Doctor', 'Specialty', 'Appts', 'Completed', 'No-shows', 'Cancelled'], rows: r.doctors },
        { heading: 'Lab turnaround', head: ['Test', 'Released', 'Avg. hours'], rows: r.lab },
        { heading: 'Daily appointments', head: ['Date', 'Total', 'Completed', 'Cancelled', 'No-shows'], rows: r.daily },
      ],
      clinic.clinic,
    );
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Appointments, no-shows, patient volume, lab turnaround, and consultation revenue."
        actions={
          <>
            <button className="btn-outline" onClick={exportCsv} disabled={!data}>
              <Download size={15} /> CSV
            </button>
            <button className="btn-primary" onClick={exportPdf} disabled={!data || !clinic}>
              <FileText size={15} /> PDF
            </button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="from">From</label>
          <input id="from" type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="to">To</label>
          <input id="to" type="date" className="input" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </div>
        {[7, 30, 90].map((d) => (
          <button key={d} className="btn-ghost btn-sm" onClick={() => { setTo(today); setFrom(addDays(today, -(d - 1))); }}>
            Last {d} days
          </button>
        ))}
      </div>

      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Appointments" value={data.totals.appointments} icon={<CalendarCheck size={20} />} tone="dark" />
            <StatCard label="Patients seen" value={data.totals.uniquePatientsSeen} icon={<Users size={20} />} tone="pink" />
            <StatCard label="New patients" value={data.totals.newPatients} icon={<UserPlus size={20} />} tone="white" />
            <StatCard label="Lab results released" value={data.totals.labResultsReleased} icon={<FlaskConical size={20} />} tone="white" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Completed" value={data.totals.completed} />
            <Metric label="No-show rate" value={`${data.totals.noShowRate}%`} sub={`${data.totals.noShows} no-shows · ${data.totals.cancelled} cancelled`} />
            <Metric label="Avg. lab turnaround" value={`${data.totals.avgLabTurnaroundHours} h`} sub="Order to release" />
            <Metric label="Consultation revenue" value={peso(data.totals.consultationRevenue)} sub={`${data.totals.walkIns} walk-ins`} />
          </div>

          <section className="card-pad">
            <SectionTitle>Daily appointments</SectionTitle>
            <DailyChart daily={data.daily} />
          </section>

          <div className="grid gap-6 xl:grid-cols-2">
            <section className="card-pad">
              <SectionTitle>By doctor</SectionTitle>
              {data.byDoctor.length === 0 ? (
                <p className="text-sm text-muted">No appointments in this range.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr><th>Doctor</th><th className="text-right">Appts</th><th className="text-right">Completed</th><th className="text-right">No-shows</th><th className="text-right">Cancelled</th></tr>
                    </thead>
                    <tbody>
                      {data.byDoctor.map((d) => (
                        <tr key={d.doctorId}>
                          <td>{d.name}<span className="block text-xs text-muted">{d.specialty}</span></td>
                          <td className="text-right tabular-nums">{d.total}</td>
                          <td className="text-right tabular-nums">{d.completed}</td>
                          <td className="text-right tabular-nums">{d.noShows}</td>
                          <td className="text-right tabular-nums">{d.cancelled}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <section className="card-pad">
              <SectionTitle>Lab turnaround</SectionTitle>
              {data.labTurnaround.length === 0 ? (
                <p className="text-sm text-muted">No results released in this range.</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr><th>Test</th><th className="text-right">Released</th><th className="text-right">Avg. hours</th></tr>
                  </thead>
                  <tbody>
                    {data.labTurnaround.map((l) => (
                      <tr key={l.test}>
                        <td>{l.test}</td>
                        <td className="text-right tabular-nums">{l.count}</td>
                        <td className="text-right tabular-nums">{l.avgHours}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  );
}

function Metric({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="card-pad">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-brand-900">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

/** Stacked bars: completed (dark pink) and other bookings (pink) per day. */
function DailyChart({ daily }: { daily: Summary['daily'] }) {
  const max = Math.max(1, ...daily.map((d) => d.total));
  const H = 160;
  const barW = Math.max(4, Math.min(28, 640 / daily.length - 4));
  const W = daily.length * (barW + 4) + 32;
  const labelEvery = Math.ceil(daily.length / 10);
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-700" /> Completed</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-300" /> Other bookings</span>
      </div>
      <div className="overflow-x-auto">
        <svg width={W} height={H + 28} role="img" aria-label="Daily appointments chart">
          <line x1={28} x2={W} y1={H} y2={H} stroke="#FFC6DD" />
          <text x={22} y={10} textAnchor="end" fontSize={10} fill="#6E5563">{max}</text>
          <text x={22} y={H} textAnchor="end" fontSize={10} fill="#6E5563">0</text>
          {daily.map((d, i) => {
            const x = 32 + i * (barW + 4);
            const totalH = (d.total / max) * (H - 8);
            const doneH = (n(d.COMPLETED) / max) * (H - 8);
            return (
              <g key={d.date}>
                <title>{`${d.date}: ${d.total} booked, ${n(d.COMPLETED)} completed`}</title>
                <rect x={x} y={H - totalH} width={barW} height={Math.max(0, totalH - doneH)} rx={2} fill="#FF99C2" />
                <rect x={x} y={H - doneH} width={barW} height={doneH} rx={2} fill="#B0175C" />
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={H + 16} textAnchor="middle" fontSize={10} fill="#6E5563">{d.date.slice(5)}</text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
