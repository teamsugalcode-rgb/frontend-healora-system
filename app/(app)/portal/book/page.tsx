'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Search, Stethoscope } from 'lucide-react';
import { SlotPicker } from '@/components/booking/slot-picker';
import { Loading, Notice, PageHeader, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatLongDate, formatTime, peso } from '@/lib/format';
import { useT, type TKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { Appointment, AppointmentType, DoctorSummary, Slot } from '@/types';

const STEPS: TKey[] = ['book.step1', 'book.step2', 'book.step3', 'book.step4'];
const TYPES: AppointmentType[] = ['NEW', 'FOLLOW_UP', 'LAB_REVIEW'];

/** UC-1: a patient books in four steps (NFR-4.2 allows at most five). */
export default function BookPage() {
  useRequireRole(['PATIENT']);
  const t = useT();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [doctor, setDoctor] = useState<DoctorSummary | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState('');
  const [type, setType] = useState<AppointmentType>('NEW');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<(Appointment & { requiresPhoneConfirmation?: boolean }) | null>(null);

  const { data: doctors, isLoading } = useQuery({
    queryKey: ['doctors'],
    queryFn: async () => (await api.get<DoctorSummary[]>('/doctors')).data,
  });
  const specialties = useMemo(() => [...new Set((doctors ?? []).map((d) => d.specialty))].sort(), [doctors]);
  const filtered = (doctors ?? []).filter((d) => {
    const q = search.toLowerCase();
    const matches = !q || `${d.user.firstName} ${d.user.lastName} ${d.specialty}`.toLowerCase().includes(q);
    return matches && (!specialty || d.specialty === specialty);
  });

  const confirm = async () => {
    if (!doctor || !slot) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/appointments', { doctorId: doctor.id, startAt: slot.startAt, reason, type });
      setBooked(data);
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      if (errorData(err)?.code === 'SLOT_TAKEN') {
        // UC-1 alternate flow: slot became unavailable — ask for a new one.
        setSlot(null);
        setStep(1);
        void qc.invalidateQueries({ queryKey: ['availability', doctor.id] });
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (booked) {
    return (
      <div className="card-pad mx-auto max-w-xl text-center">
        <CheckCircle2 size={52} className="mx-auto text-brand-600" />
        <h1 className="mt-4 text-2xl font-bold">{booked.status === 'CONFIRMED' ? 'Appointment confirmed!' : 'Request received'}</h1>
        <p className="mt-2 text-muted">
          {formatLongDate(booked.startAt)} at {formatTime(booked.startAt)} with {doctorName(booked.doctor)}.
        </p>
        <p className="mt-1 text-sm text-muted">Reference: <span className="font-mono font-semibold text-brand-800">{booked.referenceNo}</span></p>
        {booked.status === 'PENDING' && (
          <div className="mt-4 text-left">
            <Notice tone="warn">
              {booked.requiresPhoneConfirmation
                ? 'Because of missed appointments, the clinic will call you to confirm this booking.'
                : 'The clinic will confirm your appointment soon. We will notify you.'}
            </Notice>
          </div>
        )}
        <div className="mt-6 flex justify-center gap-2">
          <Link href="/portal/appointments" className="btn-primary">
            View my appointments
          </Link>
          <Link href="/dashboard" className="btn-outline">
            Done
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={t('book.title')} />
      <ol className="mb-6 grid grid-cols-4 gap-2" aria-label="Booking steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-col gap-1.5" aria-current={i === step ? 'step' : undefined}>
            <span className={cn('h-1.5 rounded-full', i <= step ? 'bg-brand-600' : 'bg-brand-100')} />
            <span className={cn('hidden text-xs font-medium sm:block', i === step ? 'text-brand-800' : 'text-muted')}>
              {i + 1}. {t(s)}
            </span>
          </li>
        ))}
      </ol>

      {error && (
        <div className="mb-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="card-pad">
        <h2 className="mb-4 text-lg font-bold">{t(STEPS[step])}</h2>

        {step === 0 && (
          <>
            <div className="mb-4 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input pl-9" placeholder={t('book.search')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('book.search')} />
              </div>
              <select className="input sm:w-60" value={specialty} onChange={(e) => setSpecialty(e.target.value)} aria-label="Specialty">
                <option value="">All specialties</option>
                {specialties.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {isLoading ? (
              <Loading />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filtered.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDoctor(d);
                      setSlot(null);
                      setStep(1);
                    }}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors hover:border-brand-400 hover:bg-brand-50',
                      doctor?.id === d.id ? 'border-brand-600 bg-brand-50' : 'border-brand-100',
                    )}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white">
                      <Stethoscope size={20} />
                    </span>
                    <span>
                      <span className="block font-bold">{doctorName(d)}</span>
                      <span className="block text-sm text-brand-700">{d.specialty}</span>
                      {d.consultationFee && <span className="block text-xs text-muted">Consultation {peso(d.consultationFee)}</span>}
                    </span>
                  </button>
                ))}
                {!filtered.length && <p className="text-sm text-muted">No doctors match your search.</p>}
              </div>
            )}
          </>
        )}

        {step === 1 && doctor && (
          <>
            <p className="mb-4 text-sm text-muted">
              {doctorName(doctor)} · {doctor.specialty}
            </p>
            <SlotPicker doctorId={doctor.id} value={slot} onChange={setSlot} />
          </>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <span className="label">{t('book.visitType')}</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {TYPES.map((ty) => (
                  <button
                    key={ty}
                    type="button"
                    onClick={() => setType(ty)}
                    aria-pressed={type === ty}
                    className={cn('rounded-xl border px-3 py-2.5 text-sm font-semibold', type === ty ? 'border-brand-700 bg-brand-700 text-white' : 'border-brand-200 hover:bg-brand-50')}
                  >
                    {t(`book.${ty}` as TKey)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="reason">
                {t('book.step3')}
              </label>
              <textarea id="reason" className="input min-h-28" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Cough and fever for 3 days" />
              <p className="hint">Only your clinic team sees this.</p>
            </div>
          </div>
        )}

        {step === 3 && doctor && slot && (
          <dl className="divide-y divide-brand-50 text-sm">
            {[
              ['Doctor', `${doctorName(doctor)} (${doctor.specialty})`],
              ['Date', formatLongDate(slot.startAt)],
              ['Time', `${formatTime(slot.startAt)} – ${formatTime(slot.endAt)}`],
              [t('book.visitType'), t(`book.${type}` as TKey)],
              [t('book.step3'), reason],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between">
                <dt className="text-muted">{k}</dt>
                <dd className="font-semibold sm:text-right">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-6 flex justify-between gap-2 border-t border-brand-50 pt-4">
          <button className="btn-outline" disabled={step === 0} onClick={() => setStep(step - 1)}>
            {t('common.back')}
          </button>
          {step < 3 ? (
            <button
              className="btn-primary"
              disabled={(step === 0 && !doctor) || (step === 1 && !slot) || (step === 2 && reason.trim().length < 2)}
              onClick={() => setStep(step + 1)}
            >
              {t('common.next')}
            </button>
          ) : (
            <button className="btn-primary" disabled={busy} onClick={confirm}>
              {busy ? <Spinner className="text-white" /> : <Check size={16} />} {t('book.confirm')}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
