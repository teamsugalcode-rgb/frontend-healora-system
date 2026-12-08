'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { AuthLayout } from '@/components/auth-layout';
import { CodeInput } from '@/components/code-input';
import { Notice, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import type { SessionResponse } from '@/lib/auth';
import { useAuthStore } from '@/store/auth-store';

function VerifyForm() {
  const router = useRouter();
  const userId = useSearchParams().get('userId') ?? '';
  const setSession = useAuthStore((s) => s.setSession);
  const [emailCode, setEmailCode] = useState('');
  const [mobileCode, setMobileCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<SessionResponse>('/auth/verify', { userId, emailCode, mobileCode });
      setSession(data.accessToken, data.refreshToken, data.user);
      toast.success('Welcome to Healora!');
      router.replace('/dashboard');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      await api.post('/auth/verify/resend', { userId });
      toast.success('We sent new codes.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (!userId) {
    return (
      <AuthLayout title="Verify your account">
        <Notice tone="error">This link is missing information. Please log in again to get new codes.</Notice>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Verify your email and mobile" subtitle="Enter the 6-digit codes we sent to your email and to your mobile number.">
      <form onSubmit={submit} className="space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        <div>
          <label className="label" htmlFor="emailCode">Code from your email</label>
          <CodeInput id="emailCode" value={emailCode} onChange={setEmailCode} autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="mobileCode">Code from your SMS</label>
          <CodeInput id="mobileCode" value={mobileCode} onChange={setMobileCode} />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy || emailCode.length !== 6 || mobileCode.length !== 6}>
          {busy && <Spinner className="text-white" />} Verify account
        </button>
        <p className="text-center text-sm text-muted">
          Didn&apos;t get the codes?{' '}
          <button type="button" className="link" onClick={resend}>
            Send again
          </button>
        </p>
      </form>
    </AuthLayout>
  );
}

export default function VerifyAccountPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
