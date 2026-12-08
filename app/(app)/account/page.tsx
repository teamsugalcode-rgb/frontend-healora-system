'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Notice, PageHeader, SectionTitle, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { ROLE_LABELS } from '@/lib/format';
import { useAuthStore } from '@/store/auth-store';
import type { Profile } from '@/types';

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/;

export default function AccountPage() {
  const { user, setSession, setUser } = useAuthStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!PASSWORD_RULE.test(next)) return toast.error('Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.');
    if (next !== confirm) return toast.error('The new passwords do not match.');
    setBusy(true);
    try {
      const { data } = await api.post<{ accessToken: string; refreshToken: string; user: Profile }>('/auth/change-password', {
        currentPassword: current,
        newPassword: next,
      });
      setSession(data.accessToken, data.refreshToken, data.user);
      toast.success('Password changed. Other sessions were signed out.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updatePref = async (patch: Partial<Pick<Profile, 'notifyEmail' | 'notifySms' | 'twoFactorEnabled'>>) => {
    try {
      const { data } = await api.patch<Profile>('/auth/me/preferences', patch);
      setUser(data);
      toast.success('Saved');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader title="Account & security" description={`${user.email} · ${user.mobile} · ${ROLE_LABELS[user.role]}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={changePassword} className="card-pad space-y-4">
          <SectionTitle>Change password</SectionTitle>
          <div>
            <label className="label" htmlFor="cur">Current password</label>
            <input id="cur" type="password" className="input" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="new">New password</label>
            <input id="new" type="password" className="input" required autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            <p className="hint">At least 8 characters, with an uppercase letter, a lowercase letter, and a number.</p>
          </div>
          <div>
            <label className="label" htmlFor="conf">Confirm new password</label>
            <input id="conf" type="password" className="input" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <button className="btn-primary" disabled={busy}>
              {busy && <Spinner className="text-white" />} Update password
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <section className="card-pad">
            <SectionTitle>Notifications</SectionTitle>
            <p className="mb-3 text-sm text-muted">In-app notifications are always on. Messages never include medical details.</p>
            <Toggle label="Email notifications" checked={user.notifyEmail} onChange={(v) => updatePref({ notifyEmail: v })} />
            <Toggle label="SMS notifications" checked={user.notifySms} onChange={(v) => updatePref({ notifySms: v })} />
          </section>

          <section className="card-pad">
            <SectionTitle>Two-step verification</SectionTitle>
            {user.twoFactorRequired ? (
              <Notice tone="success">Two-step verification is required for your role and is always on.</Notice>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted">When on, we send a one-time code to your email and mobile each time you log in.</p>
                <Toggle label="Require a sign-in code" checked={user.twoFactorEnabled} onChange={(v) => updatePref({ twoFactorEnabled: v })} />
              </>
            )}
          </section>

          {user.role === 'DOCTOR' && <DoctorProfileCard />}
        </div>
      </div>
    </>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 py-2 text-sm font-medium">
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-brand-700' : 'bg-brand-100'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

/** Doctor bio and digital signature used on prescriptions and certificates (FR-6.9). */
function DoctorProfileCard() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['doctor', 'me'],
    queryFn: async () => (await api.get<{ bio: string | null; signatureData: string | null; licenseNumber: string }>('/doctors/me')).data,
  });
  const [bio, setBio] = useState('');
  useEffect(() => setBio(data?.bio ?? ''), [data]);

  const save = async (patch: { bio?: string; signatureData?: string }) => {
    try {
      await api.patch('/doctors/me', patch);
      toast.success('Saved');
      void qc.invalidateQueries({ queryKey: ['doctor', 'me'] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const onFile = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) return toast.error('Use a PNG or JPEG image');
    if (file.size > 250_000) return toast.error('The image must be under 250 KB');
    const reader = new FileReader();
    reader.onload = () => void save({ signatureData: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return (
    <section className="card-pad space-y-4">
      <SectionTitle>Doctor profile</SectionTitle>
      <div>
        <label className="label" htmlFor="bio">Bio shown to patients</label>
        <textarea id="bio" className="input" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} />
        <div className="mt-2 flex justify-end">
          <button className="btn-outline btn-sm" onClick={() => save({ bio })}>
            Save bio
          </button>
        </div>
      </div>
      <div>
        <span className="label">Digital signature</span>
        {data?.signatureData ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.signatureData} alt="Your signature" className="h-20 rounded-lg border border-brand-100 bg-white p-2" />
        ) : (
          <p className="text-sm text-muted">No signature uploaded. It appears on prescriptions and certificates.</p>
        )}
        <div className="mt-2 flex gap-2">
          <label className="btn-outline btn-sm cursor-pointer">
            Upload signature
            <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {data?.signatureData && (
            <button className="btn-ghost btn-sm" onClick={() => save({ signatureData: '' })}>
              Remove
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
