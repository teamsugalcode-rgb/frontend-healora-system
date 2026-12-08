'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { Loading, Notice, PageHeader, SectionTitle, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import type { ClinicSettings } from '@/types';

export default function SettingsPage() {
  useRequireRole(['ADMIN']);
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await api.get<ClinicSettings>('/settings')).data,
  });
  const [s, setS] = useState<ClinicSettings | null>(null);
  const [reminders, setReminders] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data) {
      setS(data);
      setReminders(data.reminders.hoursBefore.join(', '));
    }
  }, [data]);

  if (isLoading || (!s && !error)) return <Loading />;
  if (error || !s) return <Notice tone="error">{errorMessage(error)}</Notice>;

  const clinic = (k: keyof ClinicSettings['clinic']) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setS((x) => x && { ...x, clinic: { ...x.clinic, [k]: e.target.value } });
  const booking = <K extends keyof ClinicSettings['booking']>(k: K, v: ClinicSettings['booking'][K]) =>
    setS((x) => x && { ...x, booking: { ...x.booking, [k]: v } });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const hours = reminders
      .split(',')
      .map((h) => Number(h.trim()))
      .filter((h) => Number.isFinite(h) && h > 0);
    setBusy(true);
    try {
      await api.put('/settings', { ...s, reminders: { hoursBefore: hours } });
      toast.success('Settings saved');
      void qc.invalidateQueries({ queryKey: ['settings'] });
      void qc.invalidateQueries({ queryKey: ['public-settings'] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save}>
      <PageHeader
        title="Clinic settings"
        actions={
          <button className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="text-white" /> : <Save size={15} />} Save settings
          </button>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-pad">
          <SectionTitle>Clinic profile</SectionTitle>
          <p className="mb-4 text-sm text-muted">Shown on the website, prescriptions, certificates, and lab reports.</p>
          <div className="space-y-4">
            {(
              [
                ['name', 'Clinic name'],
                ['tagline', 'Tagline'],
                ['address', 'Address'],
                ['phone', 'Phone'],
                ['email', 'Email'],
              ] as const
            ).map(([k, label]) => (
              <div key={k}>
                <label className="label" htmlFor={`c-${k}`}>{label}</label>
                <input id={`c-${k}`} className="input" value={s.clinic[k]} onChange={clinic(k)} required={k === 'name'} />
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-6">
          <section className="card-pad">
            <SectionTitle>Booking</SectionTitle>
            <div className="space-y-4">
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={s.booking.autoConfirm} onChange={(e) => booking('autoConfirm', e.target.checked)} />
                <span>
                  Confirm online bookings automatically
                  <span className="hint block">If off, the front desk confirms each booking.</span>
                </span>
              </label>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="label" htmlFor="b-cutoff">Cancel cutoff (hours)</label>
                  <input id="b-cutoff" type="number" min={0} max={72} className="input" value={s.booking.cancellationCutoffHours} onChange={(e) => booking('cancellationCutoffHours', Number(e.target.value))} />
                </div>
                <div>
                  <label className="label" htmlFor="b-noshow">No-show limit</label>
                  <input id="b-noshow" type="number" min={1} max={20} className="input" value={s.booking.noShowThreshold} onChange={(e) => booking('noShowThreshold', Number(e.target.value))} />
                </div>
                <div>
                  <label className="label" htmlFor="b-ahead">Book up to (days)</label>
                  <input id="b-ahead" type="number" min={1} max={365} className="input" value={s.booking.maxDaysAhead} onChange={(e) => booking('maxDaysAhead', Number(e.target.value))} />
                </div>
              </div>
              <p className="hint">Patients who reach the no-show limit need front-desk confirmation for new bookings.</p>
            </div>
          </section>

          <section className="card-pad">
            <SectionTitle>Reminders and prescriptions</SectionTitle>
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="r-hours">Send reminders (hours before)</label>
                <input id="r-hours" className="input" value={reminders} onChange={(e) => setReminders(e.target.value)} placeholder="24, 2" />
                <p className="hint">Comma-separated. Sent by email and SMS according to each patient&apos;s preference.</p>
              </div>
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-brand-700"
                  checked={s.prescriptions.restrictControlledDownload}
                  onChange={(e) => setS((x) => x && { ...x, prescriptions: { restrictControlledDownload: e.target.checked } })}
                />
                <span>
                  Don&apos;t let patients download prescriptions for controlled drugs
                  <span className="hint block">They get the printed, signed copy at the clinic instead.</span>
                </span>
              </label>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
