'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { HealthItems } from '@/components/health-items';
import { Loading, Modal, PageHeader, SectionTitle, Spinner, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { formatDateOnly, formatDateTime, fullName } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { downloadJson } from '@/lib/utils';
import type { Patient } from '@/types';

interface PrivacyRequest {
  id: string;
  type: 'DATA_COPY' | 'CORRECTION' | 'WITHDRAW_CONSENT';
  details: string | null;
  status: string;
  response: string | null;
  createdAt: string;
}

const REQUEST_LABELS = {
  DATA_COPY: 'Request a copy of my data',
  CORRECTION: 'Ask for a correction',
  WITHDRAW_CONSENT: 'Withdraw my consent',
};

export default function ProfilePage() {
  const { user } = useRequireRole(['PATIENT']);
  const t = useT();
  const qc = useQueryClient();
  const { data: patient, isLoading } = useQuery({
    queryKey: ['patient', 'me'],
    queryFn: async () => (await api.get<Patient>('/patients/me')).data,
  });
  const { data: requests } = useQuery({
    queryKey: ['privacy-requests', 'mine'],
    queryFn: async () => (await api.get<PrivacyRequest[]>('/patients/me/privacy-requests')).data,
  });

  const [form, setForm] = useState({
    address: '',
    email: '',
    mobile: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
  });
  const [saving, setSaving] = useState(false);
  const [requestType, setRequestType] = useState<PrivacyRequest['type'] | null>(null);
  const [requestDetails, setRequestDetails] = useState('');

  useEffect(() => {
    if (!patient) return;
    setForm({
      address: patient.address ?? '',
      email: patient.email ?? '',
      mobile: patient.mobile ?? '',
      emergencyContactName: patient.emergencyContactName ?? '',
      emergencyContactPhone: patient.emergencyContactPhone ?? '',
      emergencyContactRelation: patient.emergencyContactRelation ?? '',
    });
  }, [patient]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/patients/me', form);
      toast.success('Profile updated');
      void qc.invalidateQueries({ queryKey: ['patient', 'me'] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const exportData = async () => {
    try {
      const { data } = await api.get('/patients/me/export');
      downloadJson(`healora-my-data-${patient?.patientCode}.json`, data);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const submitRequest = async () => {
    if (!requestType) return;
    try {
      await api.post('/patients/me/privacy-requests', { type: requestType, details: requestDetails || undefined });
      toast.success('Request sent to the clinic');
      setRequestType(null);
      setRequestDetails('');
      void qc.invalidateQueries({ queryKey: ['privacy-requests', 'mine'] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (isLoading || !patient || !user) return <Loading />;

  return (
    <>
      <PageHeader title={t('nav.profile')} description={`Patient ID ${patient.patientCode}`} />
      <div className="space-y-6">
        <section className="card-pad">
          <SectionTitle>Personal information</SectionTitle>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted">Name</dt>
              <dd className="font-semibold">{fullName(patient)}</dd>
            </div>
            <div>
              <dt className="text-muted">Birthdate</dt>
              <dd className="font-semibold">{formatDateOnly(patient.birthDate)}</dd>
            </div>
            <div>
              <dt className="text-muted">Sex</dt>
              <dd className="font-semibold">{patient.sex === 'FEMALE' ? 'Female' : 'Male'}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">To correct your name, birthdate, or sex, ask the clinic using a correction request below.</p>
        </section>

        <form onSubmit={save} className="card-pad">
          <SectionTitle>Contact details and emergency contact</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="address">Address</label>
              <input id="address" className="input" value={form.address} onChange={set('address')} autoComplete="street-address" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" className="input" value={form.email} onChange={set('email')} />
            </div>
            <div>
              <label className="label" htmlFor="mobile">Mobile</label>
              <input id="mobile" className="input" value={form.mobile} onChange={set('mobile')} />
            </div>
            <div>
              <label className="label" htmlFor="ecName">Emergency contact name</label>
              <input id="ecName" className="input" value={form.emergencyContactName} onChange={set('emergencyContactName')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="ecPhone">Their phone</label>
                <input id="ecPhone" className="input" value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} />
              </div>
              <div>
                <label className="label" htmlFor="ecRel">Relationship</label>
                <input id="ecRel" className="input" value={form.emergencyContactRelation} onChange={set('emergencyContactRelation')} />
              </div>
            </div>
          </div>
          <p className="hint">The email and mobile here are on your clinic record. Your login email and mobile stay the same.</p>
          <div className="mt-4 flex justify-end">
            <button className="btn-primary" disabled={saving}>
              {saving && <Spinner className="text-white" />} {t('common.save')}
            </button>
          </div>
        </form>

        <section className="card-pad">
          <SectionTitle>Health information</SectionTitle>
          <p className="mb-4 text-sm text-muted">Your doctor will see and verify these.</p>
          <HealthItems patientId={patient.id} items={patient.healthItems} role={user.role} queryKey={['patient', 'me']} />
        </section>

        <section className="card-pad">
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck size={18} className="text-brand-600" /> Your data privacy
            </span>
          </SectionTitle>
          <p className="text-sm text-muted">
            You gave consent on {formatDateTime(patient.consentGivenAt)}.
            {patient.consentWithdrawnAt && ` Consent withdrawn on ${formatDateTime(patient.consentWithdrawnAt)}.`} Under the Data Privacy Act
            of 2012 you may get a copy of your data, ask for corrections, or withdraw consent. Medical records are kept for the period the
            law requires.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={exportData}>
              <Download size={16} /> Download my data now
            </button>
            {(Object.keys(REQUEST_LABELS) as PrivacyRequest['type'][]).map((k) => (
              <button key={k} className="btn-outline" onClick={() => setRequestType(k)}>
                {REQUEST_LABELS[k]}
              </button>
            ))}
          </div>
          {!!requests?.length && (
            <ul className="mt-5 divide-y divide-brand-50 rounded-xl border border-brand-100">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    <span className="font-medium">{REQUEST_LABELS[r.type]}</span>
                    <span className="text-muted"> · {formatDateTime(r.createdAt)}</span>
                    {r.response && <span className="block text-muted">Clinic reply: {r.response}</span>}
                  </span>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={!!requestType} onClose={() => setRequestType(null)} title={requestType ? REQUEST_LABELS[requestType] : ''}>
        <label className="label" htmlFor="req-details">Details</label>
        <textarea
          id="req-details"
          className="input min-h-28"
          value={requestDetails}
          onChange={(e) => setRequestDetails(e.target.value)}
          placeholder={requestType === 'CORRECTION' ? 'What should be corrected?' : 'Anything the clinic should know (optional)'}
        />
        {requestType === 'WITHDRAW_CONSENT' && (
          <p className="mt-2 text-xs text-muted">
            Withdrawing consent stops further processing except where the law requires us to keep your medical records.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => setRequestType(null)}>
            {t('common.cancel')}
          </button>
          <button className="btn-primary" onClick={submitRequest}>
            Send request
          </button>
        </div>
      </Modal>
    </>
  );
}
