import type { PersonName, Role } from '@/types';

/** All dates are shown in Philippine Standard Time (NFR-4.5). */
export const TIME_ZONE = process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Manila';

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-PH', { timeZone: TIME_ZONE, ...opts });

export const formatDate = (value?: string | Date | null) =>
  value ? fmt({ month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value)) : '—';

export const formatLongDate = (value?: string | Date | null) =>
  value ? fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(value)) : '—';

export const formatTime = (value?: string | Date | null) =>
  value ? fmt({ hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : '—';

export const formatDateTime = (value?: string | Date | null) =>
  value ? fmt({ month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value)) : '—';

/** A "@db.Date" value (birthdate) — format in UTC so the day never shifts. */
export const formatDateOnly = (value?: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
    : '—';

/** Today's date in clinic time as YYYY-MM-DD. */
export function clinicToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayShort(date: string) {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', weekday: 'short' }).format(new Date(`${date}T00:00:00Z`));
}

export function dayNumber(date: string) {
  return Number(date.slice(8, 10));
}

export function monthShort(date: string) {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'UTC', month: 'short' }).format(new Date(`${date}T00:00:00Z`));
}

export function age(birthDate?: string | null): string {
  if (!birthDate) return '—';
  const b = new Date(birthDate);
  const now = new Date();
  let years = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) years--;
  return `${years}`;
}

export const fullName = (p?: (PersonName & { middleName?: string | null }) | null) =>
  p ? [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') : '—';

export const doctorName = (d?: { user: PersonName } | null) => (d ? `Dr. ${d.user.firstName} ${d.user.lastName}` : '—');

export const peso = (value?: number | string | null) =>
  value === null || value === undefined || value === ''
    ? '—'
    : new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(value));

export const ROLE_LABELS: Record<Role, string> = {
  PATIENT: 'Patient',
  DOCTOR: 'Doctor',
  RECEPTIONIST: 'Receptionist',
  NURSE: 'Nurse',
  LAB_STAFF: 'Lab Staff',
  ADMIN: 'Administrator',
};

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const humanize = (value: string) => value.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
