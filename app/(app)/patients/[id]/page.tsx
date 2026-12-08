'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { HealthItems } from '@/components/health-items';
import { LabValuesTable } from '@/components/lab-values';
import { Loading, Modal, Notice, PageHeader, SectionTitle, Spinner, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { age, doctorName, formatDateOnly, formatDateTime, fullName } from '@/lib/format';
import type { Patient, PatientSummary, Visit } from '@/types';

type HistoryVisit = Omit<Visit, 'patient'> & { doctor: Visit['doctor'] };

export default function PatientDetailPage({ params }: { params: { id: string } }) {
  const { user } = useRequireRole(['RECEPTIONIST', 'NURSE', 'DOCTOR', 'LAB_STAFF']);
  const queryKey = ['patient', params.id];
  const { data: patient, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get<Patient>(`/patients/${params.id}`)).data,
  });
  const clinical = user?.role === 'DOCTOR' || user?.role === 'NURSE';
  const { data: history } = useQuery({
    queryKey: ['patient-history', params.id],
    enabled: clinical,
    queryFn: async () => (await api.get<HistoryVisit[]>(`/patients/${params.id}/history`)).data,
  });
  const [editing, setEditing] = useState(false);

  if (isLoading) return <Loading />;
  if (error || !patient || !user) return <Notice tone="error">{errorMessage(error)}</Notice>;

  return (
    <>
      <PageHeader
        title={fullName(patient)}
        description={`${patient.patientCode} · ${age(patient.birthDate)} y/o ${patient.sex === 'FEMALE' ? 'female' : 'male'}`}
        actions={
          user.role === 'RECEPTIONIST' && (
            <button className="btn-outline" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit details
            </button>
          )
        }
      />
      <div className="space-y-6">
        <section className="card-pad">
          <SectionTitle>Details</SectionTitle>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Birthdate', formatDateOnly(patient.birthDate)],
              ['Mobile', patient.mobile],
              ['Email', patient.email ?? '—'],
              ['Address', patient.address ?? '—'],
              ['Emergency contact', patient.emergencyContactName ? `${patient.emergencyContactName} (${patient.emergencyContactRelation ?? '—'}) ${patient.emergencyContactPhone ?? ''}` : '—'],
              ['Consent given', formatDateTime(patient.consentGivenAt)],
              ['Portal account', patient.user ? `${patient.user.email} · ${patient.user.status.toLowerCase()}` : 'None'],
              ['Record status', patient.isActive ? 'Active' : 'Inactive (merged)'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-muted">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {patient.consentWithdrawnAt && (
            <div className="mt-4">
              <Notice tone="warn">The patient withdrew consent on {formatDateTime(patient.consentWithdrawnAt)}.</Notice>
            </div>
          )}
        </section>

        {user.role === 'RECEPTIONIST' && <LinkRecords patient={patient} />}

        <section className="card-pad">
          <SectionTitle>Allergies, conditions, medications</SectionTitle>
          <HealthItems patientId={patient.id} items={patient.healthItems} role={user.role} queryKey={queryKey} />
        </section>

        {clinical && (
          <section className="card-pad">
            <SectionTitle>Visit history</SectionTitle>
            {!history ? (
              <Loading />
            ) : history.length === 0 ? (
              <p className="text-sm text-muted">No visits yet.</p>
            ) : (
              <ol className="relative space-y-5 border-l-2 border-brand-100 pl-5">
                {history.map((v) => (
                  <li key={v.id}>
                    <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-brand-500" />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{formatDateTime(v.appointment?.startAt ?? v.createdAt)}</span>
                      <span className="text-sm text-muted">{doctorName(v.doctor)}</span>
                      <StatusBadge status={v.status} />
                      <Link href={`/visits/${v.id}`} className="link text-xs">
                        Open
                      </Link>
                    </div>
                    <div className="mt-1 space-y-0.5 text-sm">
                      {v.chiefComplaint && <p><span className="text-muted">Complaint:</span> {v.chiefComplaint}</p>}
                      {v.diagnosis && <p><span className="text-muted">Diagnosis:</span> <strong>{v.diagnosis}</strong></p>}
                      {v.treatmentPlan && <p><span className="text-muted">Plan:</span> {v.treatmentPlan}</p>}
                      {v.prescriptions.length > 0 && (
                        <p><span className="text-muted">Rx:</span> {v.prescriptions.flatMap((r) => r.items.map((i) => `${i.genericName} ${i.dosage}`)).join('; ')}</p>
                      )}
                    </div>
                    {v.labOrders.filter((o) => o.values.length).map((o) => (
                      <details key={o.id} className="mt-2 rounded-xl border border-brand-100 text-sm">
                        <summary className="cursor-pointer px-3 py-2 font-medium">
                          {o.labTest.name} <StatusBadge status={o.status} />
                        </summary>
                        <LabValuesTable values={o.values} />
                      </details>
                    ))}
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>
      {editing && <EditPatientModal patient={patient} onClose={() => setEditing(false)} />}
    </>
  );
}

/** Links a self-registered account to this existing clinic record after staff confirm the match (FR-1.7). */
function LinkRecords({ patient }: { patient: Patient }) {
  const qc = useQueryClient();
  const { data: matches } = useQuery({
    queryKey: ['patient-matches', patient.id],
    queryFn: async () => (await api.get<PatientSummary[]>(`/patients/${patient.id}/possible-matches`)).data,
  });
  const [busy, setBusy] = useState<string | null>(null);
  if (!matches?.length) return null;

  const link = async (m: PatientSummary) => {
    const existing = patient.userId ? m : patient;
    const account = patient.userId ? patient : m;
    if (!window.confirm(`Merge ${account.patientCode} (portal account) into clinic record ${existing.patientCode}? This cannot be undone.`)) return;
    setBusy(m.id);
    try {
      await api.post(`/patients/${existing.id}/link-account`, { accountPatientId: account.id });
      toast.success('Records linked');
      void qc.invalidateQueries({ queryKey: ['patient'] });
      void qc.invalidateQueries({ queryKey: ['patient-matches'] });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card-pad border-amber-200">
      <SectionTitle>Possible duplicate records</SectionTitle>
      <p className="mb-3 text-sm text-muted">These records share a last name and birthdate, or a mobile number. Confirm the identity with the patient before linking.</p>
      <ul className="divide-y divide-brand-50 rounded-xl border border-brand-100">
        {matches.map((m) => {
          const canLink = !!m.userId !== !!patient.userId;
          return (
            <li key={m.id} className="flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span>
                <Link href={`/patients/${m.id}`} className="font-semibold text-brand-800 hover:underline">
                  {fullName(m)}
                </Link>{' '}
                <span className="text-muted">
                  · {m.patientCode} · {formatDateOnly(m.birthDate)} · {m.mobile} · {m.userId ? 'has portal account' : 'clinic record only'}
                </span>
              </span>
              {canLink && (
                <button className="btn-secondary btn-sm" disabled={busy === m.id} onClick={() => link(m)}>
                  {busy === m.id ? <Spinner /> : <Link2 size={14} />} Link records
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EditPatientModal({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setForm({
      firstName: patient.firstName,
      middleName: patient.middleName ?? '',
      lastName: patient.lastName,
      birthDate: patient.birthDate.slice(0, 10),
      sex: patient.sex,
      mobile: patient.mobile,
      email: patient.email ?? '',
      address: patient.address ?? '',
      emergencyContactName: patient.emergencyContactName ?? '',
      emergencyContactPhone: patient.emergencyContactPhone ?? '',
      emergencyContactRelation: patient.emergencyContactRelation ?? '',
    });
  }, [patient]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
      await api.patch(`/patients/${patient.id}`, body);
      toast.success('Patient updated');
      await qc.invalidateQueries({ queryKey: ['patient', patient.id] });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const fields: [string, string, string?][] = [
    ['firstName', 'First name'],
    ['middleName', 'Middle name'],
    ['lastName', 'Last name'],
    ['birthDate', 'Birthdate', 'date'],
    ['mobile', 'Mobile'],
    ['email', 'Email', 'email'],
    ['address', 'Address'],
    ['emergencyContactName', 'Emergency contact'],
    ['emergencyContactPhone', 'Their phone'],
    ['emergencyContactRelation', 'Relationship'],
  ];

  return (
    <Modal open onClose={onClose} title="Edit patient details" wide>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        {fields.map(([k, label, type]) => (
          <div key={k}>
            <label className="label" htmlFor={`e-${k}`}>{label}</label>
            <input id={`e-${k}`} type={type ?? 'text'} className="input" value={form[k] ?? ''} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))} />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="e-sex">Sex</label>
          <select id="e-sex" className="input" value={form.sex ?? ''} onChange={(e) => setForm((f) => ({ ...f, sex: e.target.value }))}>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
          </select>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy}>
            {busy && <Spinner className="text-white" />} Save
          </button>
        </div>
      </form>
    </Modal>
  );
}
