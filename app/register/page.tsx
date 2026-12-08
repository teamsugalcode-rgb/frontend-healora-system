'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthLayout } from '@/components/auth-layout';
import { Notice, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export default function RegisterPage() {
  const router = useRouter();
  const t = useT();
  const [form, setForm] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    birthDate: '',
    sex: '',
    mobile: '',
    email: '',
    password: '',
    confirm: '',
    consent: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PASSWORD_RULE.test(form.password)) {
      setError('Password must be at least 8 characters with an uppercase letter, a lowercase letter, and a number.');
      return;
    }
    if (form.password !== form.confirm) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const { confirm: _c, middleName, ...rest } = form;
      const { data } = await api.post<{ userId: string }>('/auth/register', { ...rest, middleName: middleName || undefined });
      router.push(`/verify-account?userId=${data.userId}`);
    } catch (err) {
      const d = errorData<{ userId?: string }>(err);
      if (d?.code === 'VERIFICATION_REQUIRED' && d.userId) {
        router.push(`/verify-account?userId=${d.userId}`);
        return;
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Create your patient account"
      subtitle={
        <>
          {t('auth.haveAccount')}{' '}
          <Link href="/login" className="link">
            {t('auth.login')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="firstName">First name</label>
            <input id="firstName" className="input" required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
          </div>
          <div>
            <label className="label" htmlFor="lastName">Last name</label>
            <input id="lastName" className="input" required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="middleName">Middle name <span className="font-normal text-muted">(optional)</span></label>
          <input id="middleName" className="input" autoComplete="additional-name" value={form.middleName} onChange={set('middleName')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="birthDate">Birthdate</label>
            <input id="birthDate" type="date" className="input" required max={new Date().toISOString().slice(0, 10)} value={form.birthDate} onChange={set('birthDate')} />
          </div>
          <div>
            <label className="label" htmlFor="sex">Sex</label>
            <select id="sex" className="input" required value={form.sex} onChange={set('sex')}>
              <option value="">Select…</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="mobile">Mobile number</label>
            <input id="mobile" className="input" required inputMode="tel" autoComplete="tel" placeholder="09171234567" value={form.mobile} onChange={set('mobile')} />
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" required autoComplete="email" value={form.email} onChange={set('email')} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" className="input" required autoComplete="new-password" value={form.password} onChange={set('password')} />
          </div>
          <div>
            <label className="label" htmlFor="confirm">Confirm password</label>
            <input id="confirm" type="password" className="input" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </div>
        </div>
        <p className="hint -mt-2">At least 8 characters, with an uppercase letter, a lowercase letter, and a number.</p>

        <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-xs leading-relaxed text-ink">
          <p className="font-semibold text-brand-900">Data privacy consent</p>
          <p className="mt-1 text-muted">
            Healora collects your personal and health information to schedule your care, keep your medical records, and send you
            notices about your appointments and results. Your data is protected under the Data Privacy Act of 2012 (RA 10173). Only
            clinic staff who need it for your care can see it, and every access is logged. You may request a copy of your data,
            ask for corrections, or withdraw consent at any time, subject to medical record retention rules.
          </p>
          <label className="mt-3 flex items-start gap-2.5 text-sm text-ink">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={form.consent} onChange={set('consent')} required />
            <span>I have read and agree to the processing of my personal and health information as described above.</span>
          </label>
        </div>

        <button className="btn-primary w-full py-3" disabled={busy || !form.consent}>
          {busy && <Spinner className="text-white" />} {t('auth.register')}
        </button>
      </form>
    </AuthLayout>
  );
}
