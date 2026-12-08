'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  type LucideIcon,
  BarChart3,
  Bell,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  ChevronDown,
  ClipboardList,
  FileClock,
  FlaskConical,
  Languages,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Pill,
  Settings,
  ShieldCheck,
  TestTubes,
  UserCog,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { NotificationBell } from '@/components/shell/notification-bell';
import { IdleTimer } from '@/components/shell/idle-timer';
import { useLogout } from '@/lib/auth';
import { useT, type TKey } from '@/lib/i18n';
import { ROLE_LABELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuthStore, usePrefStore } from '@/store/auth-store';
import type { Role } from '@/types';

type NavItem = { href: string; label: TKey; icon: LucideIcon };

const NAV: Record<Role, NavItem[]> = {
  PATIENT: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/portal/book', label: 'nav.book', icon: CalendarPlus },
    { href: '/portal/appointments', label: 'nav.myAppointments', icon: CalendarCheck },
    { href: '/portal/prescriptions', label: 'nav.prescriptions', icon: Pill },
    { href: '/portal/lab-results', label: 'nav.labResults', icon: FlaskConical },
    { href: '/portal/profile', label: 'nav.profile', icon: UserRound },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
  DOCTOR: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/queue', label: 'nav.queue', icon: ListOrdered },
    { href: '/appointments', label: 'nav.appointments', icon: CalendarCheck },
    { href: '/patients', label: 'nav.patients', icon: Users },
    { href: '/lab', label: 'nav.lab', icon: FlaskConical },
    { href: '/schedules', label: 'nav.schedules', icon: CalendarClock },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
  RECEPTIONIST: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/appointments', label: 'nav.appointments', icon: CalendarCheck },
    { href: '/queue', label: 'nav.queue', icon: ListOrdered },
    { href: '/patients', label: 'nav.patients', icon: Users },
    { href: '/schedules', label: 'nav.schedules', icon: CalendarClock },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
  NURSE: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/queue', label: 'nav.queue', icon: ListOrdered },
    { href: '/appointments', label: 'nav.appointments', icon: CalendarCheck },
    { href: '/patients', label: 'nav.patients', icon: Users },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
  LAB_STAFF: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/lab', label: 'nav.lab', icon: FlaskConical },
    { href: '/patients', label: 'nav.patients', icon: Users },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
  ADMIN: [
    { href: '/dashboard', label: 'nav.dashboard', icon: LayoutDashboard },
    { href: '/admin/users', label: 'nav.users', icon: UserCog },
    { href: '/appointments', label: 'nav.appointments', icon: CalendarCheck },
    { href: '/schedules', label: 'nav.schedules', icon: CalendarClock },
    { href: '/admin/lab-tests', label: 'nav.labTests', icon: TestTubes },
    { href: '/admin/reports', label: 'nav.reports', icon: BarChart3 },
    { href: '/admin/audit-logs', label: 'nav.audit', icon: FileClock },
    { href: '/admin/privacy-requests', label: 'nav.privacy', icon: ShieldCheck },
    { href: '/admin/settings', label: 'nav.settings', icon: Settings },
    { href: '/notifications', label: 'nav.notifications', icon: Bell },
  ],
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user)!;
  const { lang, setLang } = usePrefStore();
  const t = useT();
  const logout = useLogout();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const nav = NAV[user.role];
  const active = nav
    .filter((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <div className="flex min-h-screen">
      <IdleTimer timeoutMinutes={user.sessionTimeoutMinutes} />
      {mobileOpen && (
        <button className="fixed inset-0 z-40 bg-brand-950/40 lg:hidden" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-gradient-to-b from-brand-800 via-brand-700 to-brand-900 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between px-5 py-6">
          <Link href="/dashboard">
            <Logo light />
          </Link>
          <button className="rounded-full p-1.5 text-white/80 hover:bg-white/10 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X size={18} />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-6">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active === href ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-full px-4 py-2.5 text-sm transition-colors',
                active === href ? 'bg-white font-semibold text-brand-800 shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white',
              )}
            >
              <Icon size={18} strokeWidth={1.9} />
              {t(label)}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/15 px-5 py-4 text-xs text-white/70">
          <div className="font-semibold text-white">{ROLE_LABELS[user.role]}</div>
          {user.patientCode && <div>Patient ID {user.patientCode}</div>}
          {user.specialty && <div>{user.specialty}</div>}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-brand-100 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <button className="rounded-full border border-brand-100 p-2 text-brand-800 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
                <Menu size={18} />
              </button>
              <span className="text-sm font-bold text-brand-800 lg:hidden">Healora</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="btn-ghost btn-sm border border-brand-100"
                onClick={() => setLang(lang === 'en' ? 'fil' : 'en')}
                aria-label={`Switch language to ${t('common.language')}`}
              >
                <Languages size={15} /> <span className="hidden sm:inline">{t('common.language')}</span>
              </button>
              <NotificationBell />
              <div className="relative" ref={menuRef}>
                <button
                  className="flex items-center gap-2 rounded-full border border-brand-100 py-1 pl-1 pr-2.5 hover:bg-brand-50"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white">
                    {user.firstName.charAt(0)}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[10rem] truncate text-sm font-semibold text-ink">
                      {user.role === 'DOCTOR' ? 'Dr. ' : ''}
                      {user.firstName} {user.lastName}
                    </span>
                    <span className="block text-xs text-muted">{ROLE_LABELS[user.role]}</span>
                  </span>
                  <ChevronDown size={14} className="text-muted" />
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-brand-100 bg-white py-1 shadow-xl">
                    <Link role="menuitem" href="/account" className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-brand-50">
                      <ClipboardList size={15} className="text-brand-600" /> {t('nav.account')}
                    </Link>
                    <button role="menuitem" onClick={() => void logout()} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-brand-50">
                      <LogOut size={15} className="text-brand-600" /> {t('nav.logout')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
