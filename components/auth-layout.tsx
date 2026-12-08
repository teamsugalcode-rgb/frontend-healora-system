import Link from 'next/link';
import type { ReactNode } from 'react';
import { CalendarCheck, FlaskConical, Pill, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/logo';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-500 via-brand-700 to-brand-900 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-brand-400/30" />
        <Link href="/" className="relative">
          <Logo light />
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-4xl font-extrabold leading-tight">Your care, one login away.</h2>
          <p className="mt-3 text-white/80">Book appointments, and see your prescriptions and lab results, securely and anytime.</p>
          <ul className="mt-8 space-y-3 text-sm">
            {[
              [CalendarCheck, 'Book with your doctor in a few taps'],
              [Pill, 'Prescriptions with a verifiable QR code'],
              [FlaskConical, 'Lab results once your doctor releases them'],
              [ShieldCheck, 'Protected under the Data Privacy Act of 2012'],
            ].map(([Icon, text]) => {
              const I = Icon as typeof CalendarCheck;
              return (
                <li key={text as string} className="flex items-center gap-3">
                  <span className="rounded-full bg-white/15 p-2">
                    <I size={16} />
                  </span>
                  {text as string}
                </li>
              );
            })}
          </ul>
        </div>
      </aside>
      <main id="main" className="flex items-center justify-center bg-white px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-8 inline-block lg:hidden">
            <Logo />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-brand-950">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </main>
    </div>
  );
}
