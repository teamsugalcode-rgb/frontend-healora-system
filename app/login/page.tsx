'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthLayout } from '@/components/auth-layout';
import { CodeInput } from '@/components/code-input';
import { Notice, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import type { SessionResponse } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { useAuthStore } from '@/store/auth-store';

type LoginResponse = SessionResponse | { twoFactorRequired: true; challengeToken: string; emailHint: string; mobileHint: string };

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const t = useT();
  const setSession = useAuthStore((s) => s.setSession);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [challenge, setChallenge] = useState<{ token: string; hint: string } | null>(null);
  const [code, setCode] = useState('');

  const reason = params.get('reason');
  useEffect(() => {
    if (reason) useAuthStore.getState().clear();
  }, [reason]);

  const finish = (data: SessionResponse) => {
    setSession(data.accessToken, data.refreshToken, data.user);
    router.replace('/dashboard');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setLocked(false);
    try {
      const { data } = await api.post<LoginResponse>('/auth/login', { identifier, password });
      if ('twoFactorRequired' in data) {
        setChallenge({ token: data.challengeToken, hint: `${data.emailHint} and ${data.mobileHint}` });
      } else {
        finish(data);
      }
    } catch (err) {
      const d = errorData<{ userId?: string }>(err);
      if (d?.code === 'VERIFICATION_REQUIRED' && d.userId) {
        router.push(`/verify-account?userId=${d.userId}`);
        return;
      }
      setLocked(d?.code === 'ACCOUNT_LOCKED');
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<SessionResponse>('/auth/login/2fa', { challengeToken: challenge.token, code });
      finish(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (challenge) {
    return (
      <AuthLayout title="Two-step verification" subtitle={<>We sent a 6-digit sign-in code to {challenge.hint}.</>}>
        <form onSubmit={submitCode} className="space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          <div>
            <label className="label" htmlFor="code">
              Sign-in code
            </label>
            <CodeInput id="code" value={code} onChange={setCode} autoFocus />
          </div>
          <button className="btn-primary w-full py-3" disabled={busy || code.length !== 6}>
            {busy && <Spinner className="text-white" />} Verify and continue
          </button>
          <button type="button" className="btn-ghost w-full" onClick={() => setChallenge(null)}>
            Use a different account
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle={
        <>
          {t('auth.noAccount')}{' '}
          <Link href="/register" className="link">
            {t('auth.register')}
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {reason === 'idle' && <Notice>You were logged out after a period of inactivity to protect your information.</Notice>}
        {reason === 'expired' && <Notice>Your session ended. Please log in again.</Notice>}
        {params.get('verified') && <Notice tone="success">Your account is verified. You can now log in.</Notice>}
        {params.get('reset') && <Notice tone="success">Your password has been changed. Log in with your new password.</Notice>}
        {error && (
          <Notice tone="error">
            {error}
            {locked && (
              <>
                {' '}
                <Link href="/forgot-password" className="font-semibold underline">
                  Reset password
                </Link>
              </>
            )}
          </Notice>
        )}
        <div>
          <label className="label" htmlFor="identifier">
            {t('auth.identifier')}
          </label>
          <input
            id="identifier"
            className="input"
            autoComplete="username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com or 0917 123 4567"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">
              {t('auth.password')}
            </label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-semibold text-brand-700 hover:underline">
              {t('auth.forgot')}
            </Link>
          </div>
          <input
            id="password"
            type="password"
            className="input"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy && <Spinner className="text-white" />} {t('auth.login')}
        </button>
      </form>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
