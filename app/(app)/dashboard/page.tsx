'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FlaskConical,
  Hourglass,
  ListOrdered,
  Pill,
  ShieldCheck,
  TestTubes,
  UserCheck,
  Users,
} from 'lucide-react';
import { Loading, PageHeader, StatCard, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { doctorName, formatLongDate, formatTime, ROLE_LABELS } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useAuthStore } from '@/store/auth-store';
import type { Appointment } from '@/types';

type Dashboard = Record<string, unknown> & { role: string };

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)!;
  const t = useT();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get<Dashboard>('/dashboard')).data,
  });

  const greeting = user.role === 'DOCTOR' ? `Dr. ${user.lastName}` : user.firstName;

  return (
    <>
      <PageHeader
        title={`${t('portal.welcome')}, ${greeting}`}
        description={`${ROLE_LABELS[user.role]} · ${formatLongDate(new Date())}`}
        actions={
          user.role === 'PATIENT' ? (
            <Link href="/portal/book" className="btn-primary">
              <CalendarPlus size={16} /> {t('nav.book')}
            </Link>
          ) : null
        }
      />
      {isLoading || !data ? <Loading /> : <RoleDashboard role={user.role} data={data} />}
    </>
  );
}

function RoleDashboard({ role, data }: { role: string; data: Dashboard }) {
  const t = useT();
  const n = (k: string) => (data[k] as number | undefined) ?? 0;

  if (role === 'PATIENT') {
    const next = data.nextAppointment as (Appointment & { doctor: Appointment['doctor'] }) | null;
    return (
      <div className="space-y-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-6 text-white shadow-card sm:p-8">
          <p className="text-sm font-medium text-white/80">{t('portal.nextAppointment')}</p>
          {next ? (
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-2xl font-bold sm:text-3xl">{formatLongDate(next.startAt)}</p>
                <p className="mt-1 text-lg text-white/90">
                  {formatTime(next.startAt)} · {doctorName(next.doctor)} ({next.doctor.specialty})
                </p>
                <div className="mt-3 flex items-center gap-2 text-sm">
                  <StatusBadge status={next.status} /> <span className="text-white/80">Ref {next.referenceNo}</span>
                </div>
              </div>
              <Link href="/portal/appointments" className="btn bg-white text-brand-800 hover:bg-brand-50">
                Manage
              </Link>
            </div>
          ) : (
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xl font-semibold">{t('portal.noUpcoming')}</p>
              <Link href="/portal/book" className="btn bg-white text-brand-800 hover:bg-brand-50">
                {t('nav.book')}
              </Link>
            </div>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Link href="/portal/prescriptions">
            <StatCard tone="white" label={t('portal.activePrescriptions')} value={n('activePrescriptions')} icon={<Pill size={20} />} />
          </Link>
          <Link href="/portal/lab-results">
            <StatCard tone="white" label={t('portal.newResults')} value={n('newResults')} icon={<FlaskConical size={20} />} />
          </Link>
          <Link href="/notifications">
            <StatCard tone="white" label={t('portal.unread')} value={n('unreadNotifications')} icon={<Bell size={20} />} />
          </Link>
        </div>
      </div>
    );
  }

  if (role === 'DOCTOR') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard tone="dark" label="Appointments today" value={n('todayTotal')} icon={<CalendarCheck size={20} />} />
          <StatCard tone="pink" label="Waiting (checked in)" value={n('waiting')} icon={<Hourglass size={20} />} />
          <StatCard tone="white" label="Completed today" value={n('completedToday')} icon={<CheckCircle2 size={20} />} />
          <StatCard tone="white" label="Lab results to review" value={n('resultsToReview')} icon={<FlaskConical size={20} />} />
        </div>
        <QuickLinks
          links={[
            ['/queue', 'Open my queue', ListOrdered],
            ['/lab?view=review', 'Review lab results', FlaskConical],
            ['/schedules', 'Manage my schedule', Clock],
          ]}
        />
      </div>
    );
  }

  if (role === 'RECEPTIONIST' || role === 'NURSE') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard tone="dark" label="Appointments today" value={n('todayTotal')} icon={<CalendarCheck size={20} />} />
          <StatCard tone="pink" label="Checked in, waiting" value={n('checkedIn')} icon={<UserCheck size={20} />} />
          <StatCard tone="white" label="Completed today" value={n('completedToday')} icon={<CheckCircle2 size={20} />} />
          <StatCard tone="white" label="Pending confirmation" value={n('pendingApproval')} icon={<Hourglass size={20} />} />
        </div>
        <QuickLinks
          links={
            role === 'RECEPTIONIST'
              ? [
                  ['/appointments?new=1', 'Book for a patient', CalendarPlus],
                  ['/appointments', "Today's appointments & check-in", ClipboardCheck],
                  ['/patients?new=1', 'Register a walk-in patient', Users],
                ]
              : [
                  ['/queue', 'Record vitals for waiting patients', ListOrdered],
                  ['/patients', 'Find a patient', Users],
                ]
          }
        />
      </div>
    );
  }

  if (role === 'LAB_STAFF') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard tone="dark" label="New orders" value={n('ORDERED')} icon={<TestTubes size={20} />} />
          <StatCard tone="pink" label="Specimen collected" value={n('SPECIMEN_COLLECTED')} icon={<FlaskConical size={20} />} />
          <StatCard tone="white" label="In progress" value={n('IN_PROGRESS')} icon={<Hourglass size={20} />} />
          <StatCard tone="white" label="Awaiting doctor release" value={n('RESULTED')} icon={<ClipboardCheck size={20} />} />
        </div>
        <QuickLinks links={[['/lab', 'Open the lab worklist', FlaskConical]]} />
      </div>
    );
  }

  const byRole = (data.usersByRole as Record<string, number>) ?? {};
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard tone="dark" label="Active patients" value={n('patients')} icon={<Users size={20} />} />
        <StatCard tone="pink" label="Appointments today" value={n('todayAppointments')} icon={<CalendarCheck size={20} />} />
        <StatCard tone="white" label="Open privacy requests" value={n('openPrivacyRequests')} icon={<ShieldCheck size={20} />} />
        <StatCard
          tone="white"
          label="Staff accounts"
          value={Object.entries(byRole).reduce((s, [r, c]) => (r === 'PATIENT' ? s : s + c), 0)}
          icon={<UserCheck size={20} />}
        />
      </div>
      <div className="card-pad">
        <h2 className="mb-3 font-bold">Accounts by role</h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(byRole).map(([r, c]) => (
            <span key={r} className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-100">
              {ROLE_LABELS[r as keyof typeof ROLE_LABELS] ?? r}: {c}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function QuickLinks({ links }: { links: [string, string, typeof Clock][] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {links.map(([href, label, Icon]) => (
        <Link key={href} href={href} className="card flex items-center gap-3 p-4 font-semibold text-brand-900 transition-colors hover:bg-brand-50">
          <span className="rounded-xl bg-brand-100 p-2 text-brand-700">
            <Icon size={18} />
          </span>
          {label}
        </Link>
      ))}
    </div>
  );
}
