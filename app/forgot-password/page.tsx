'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthLayout } from '@/components/auth-layout';
import { CodeInput } from '@/components/code-input';
import { Notice, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const request = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ message: string }>('/auth/forgot-password', { identifier });
      setInfo(data.message);
      setStep('reset');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PASSWORD_RULE.test(password)) return setError('Password must be at least 8 characters with an uppercase letter, a lowercase letter, and a number.');
    if (password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { identifier, code, newPassword: password });
      router.replace('/login?reset=1');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle={
        <>
          Remembered it?{' '}
          <Link href="/login" className="link">
            Log in
          </Link>
        </>
      }
    >
      {step === 'request' ? (
        <form onSubmit={request} className="space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          <p className="text-sm text-muted">We will send a reset code to your verified email and mobile number. Resetting also unlocks a locked account.</p>
          <div>
            <label className="label" htmlFor="identifier">Email or mobile number</label>
            <input id="identifier" className="input" required autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
          </div>
          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy && <Spinner className="text-white" />} Send reset code
          </button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-5">
          {info && <Notice>{info}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <div>
            <label className="label" htmlFor="code">Reset code</label>
            <CodeInput id="code" value={code} onChange={setCode} autoFocus />
          </div>
          <div>
            <label className="label" htmlFor="password">New password</label>
            <input id="password" type="password" className="input" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="hint">At least 8 characters, with an uppercase letter, a lowercase letter, and a number.</p>
          </div>
          <div>
            <label className="label" htmlFor="confirm">Confirm new password</label>
            <input id="confirm" type="password" className="input" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <button className="btn-primary w-full py-3" disabled={busy || code.length !== 6}>
            {busy && <Spinner className="text-white" />} Set new password
          </button>
          <button type="button" className="btn-ghost w-full" onClick={() => setStep('request')}>
            Send a new code
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
