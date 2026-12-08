'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, Clock, FlaskConical, MapPin, Phone, Pill, ShieldCheck, Stethoscope } from 'lucide-react';
import { Logo } from '@/components/logo';
import { api } from '@/lib/api';
import { DAY_NAMES } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';
import type { ClinicProfile, DoctorSummary } from '@/types';

export default function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => (await api.get<{ clinic: ClinicProfile }>('/settings/public')).data,
  });
  const { data: doctors } = useQuery({
    queryKey: ['doctors'],
    queryFn: async () => (await api.get<DoctorSummary[]>('/doctors')).data,
  });

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          {user ? (
            <Link href="/dashboard" className="btn-primary">
              Go to dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">
                Log in
              </Link>
              <Link href="/register" className="btn-primary">
                Create account
              </Link>
            </>
          )}
        </nav>
      </header>

      <main id="main">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-50 via-white to-brand-100" />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 lg:grid-cols-2 lg:py-24">
            <div>
              <span className="badge bg-brand-100 text-brand-800">{settings?.clinic.name ?? 'Healora Clinic'}</span>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-brand-950 sm:text-5xl">
                Your care, <span className="text-brand-600">one login away.</span>
              </h1>
              <p className="mt-4 max-w-lg text-lg text-muted">
                Skip the queue and the phone calls. Book with your doctor online, and see your prescriptions and lab results whenever
                you need them.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={user ? '/portal/book' : '/register'} className="btn-primary px-6 py-3 text-base">
                  <CalendarCheck size={18} /> Book an appointment
                </Link>
                <Link href="/login" className="btn-outline px-6 py-3 text-base">
                  I already have an account
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: CalendarCheck, title: 'Online booking', text: 'Pick a doctor, date, and time in a few steps.' },
                { icon: Pill, title: 'Prescriptions', text: 'Download with a QR code pharmacies can verify.' },
                { icon: FlaskConical, title: 'Lab results', text: 'See results and trends after your doctor reviews them.' },
                { icon: ShieldCheck, title: 'Private & secure', text: 'Encrypted and handled under RA 10173.' },
              ].map(({ icon: Icon, title, text }, i) => (
                <div key={title} className={i % 3 === 0 ? 'rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 p-5 text-white shadow-card' : 'card p-5'}>
                  <Icon size={22} className={i % 3 === 0 ? 'text-white' : 'text-brand-600'} />
                  <h3 className={`mt-3 font-bold ${i % 3 === 0 ? 'text-white' : ''}`}>{title}</h3>
                  <p className={`mt-1 text-sm ${i % 3 === 0 ? 'text-white/85' : 'text-muted'}`}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="text-2xl font-bold text-brand-950">Our doctors</h2>
          <p className="mt-1 text-sm text-muted">Log in to see open slots and book.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(doctors ?? []).map((d) => (
              <div key={d.id} className="card p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                    <Stethoscope size={20} />
                  </span>
                  <div>
                    <div className="font-bold">
                      Dr. {d.user.firstName} {d.user.lastName}
                    </div>
                    <div className="text-sm text-brand-700">{d.specialty}</div>
                  </div>
                </div>
                {d.bio && <p className="mt-3 text-sm text-muted">{d.bio}</p>}
                <div className="mt-3 flex items-start gap-2 text-xs text-muted">
                  <Clock size={14} className="mt-0.5 shrink-0" />
                  <span>
                    {(d.schedules ?? [])
                      .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
                      .map((s) => `${DAY_NAMES[s.dayOfWeek].slice(0, 3)} ${s.startTime}–${s.endTime}`)
                      .join(' · ') || 'Schedule to be announced'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-gradient-to-r from-brand-800 to-brand-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
          <Logo light />
          <div className="space-y-1 text-white/80">
            {settings && (
              <>
                <div className="flex items-center gap-2">
                  <MapPin size={14} /> {settings.clinic.address}
                </div>
                <div className="flex items-center gap-2">
                  <Phone size={14} /> {settings.clinic.phone} · {settings.clinic.email}
                </div>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
