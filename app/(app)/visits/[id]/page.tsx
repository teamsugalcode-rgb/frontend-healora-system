'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, FileSignature, FlaskConical, History, Pill, Plus, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { HealthItems } from '@/components/health-items';
import { PrescriptionDownloadButton, PrescriptionItems } from '@/components/prescription-view';
import { Loading, Modal, Notice, PageHeader, SectionTitle, Spinner, StatusBadge } from '@/components/ui';
import { PrescriptionForm } from '@/components/visit/prescription-form';
import { VitalsPanel } from '@/components/visit/vitals-panel';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { age, formatDateTime, fullName, humanize } from '@/lib/format';
import { medicalCertificatePdf, referralLetterPdf } from '@/lib/pdf';
import { useClinic } from '@/lib/queries';
import type { LabTest, Visit } from '@/types';

const NOTE_FIELDS = [
  { key: 'chiefComplaint', label: 'Chief complaint', rows: 2 },
  { key: 'notes', label: 'Consultation notes (history, examination)', rows: 6 },
  { key: 'diagnosis', label: 'Diagnosis', rows: 2 },
  { key: 'treatmentPlan', label: 'Treatment plan', rows: 3 },
  { key: 'internalNotes', label: 'Internal notes — not visible to the patient', rows: 2 },
] as const;
type NoteKey = (typeof NOTE_FIELDS)[number]['key'];

/** UC-4: consultation workspace for the doctor; nurses record vitals here. */
export default function VisitPage({ params }: { params: { id: string } }) {
  const { user } = useRequireRole(['DOCTOR', 'NURSE']);
  const qc = useQueryClient();
  const queryKey = ['visit', params.id];
  const { data: clinic } = useClinic();
  const { data: visit, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get<Visit>(`/visits/${params.id}`)).data,
  });

  const isDoctor = user?.role === 'DOCTOR' && visit?.doctor.id === user.doctorId;
  const isOpen = visit?.status === 'OPEN';
  const [notes, setNotes] = useState<Record<NoteKey, string>>({ chiefComplaint: '', notes: '', diagnosis: '', treatmentPlan: '', internalNotes: '' });
  const [saving, setSaving] = useState(false);
  const [amendOpen, setAmendOpen] = useState(false);
  const [amendReason, setAmendReason] = useState('');
  const [rxOpen, setRxOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  const [docOpen, setDocOpen] = useState<'cert' | 'referral' | null>(null);

  useEffect(() => {
    if (!visit) return;
    setNotes({
      chiefComplaint: visit.chiefComplaint ?? '',
      notes: visit.notes ?? '',
      diagnosis: visit.diagnosis ?? '',
      treatmentPlan: visit.treatmentPlan ?? '',
      internalNotes: visit.internalNotes ?? '',
    });
  }, [visit]);

  if (isLoading) return <Loading />;
  if (error || !visit || !user) return <Notice tone="error">{errorMessage(error)}</Notice>;

  const p = visit.patient;
  const allergies = p.healthItems.filter((h) => h.type === 'ALLERGY');
  const dirty = NOTE_FIELDS.some(({ key }) => (notes[key] ?? '') !== ((visit[key as keyof Visit] as string | null | undefined) ?? ''));

  const saveNotes = async (reason?: string) => {
    setSaving(true);
    try {
      const body = isDoctor ? { ...notes, amendmentReason: reason } : { chiefComplaint: notes.chiefComplaint };
      await api.patch(`/visits/${visit.id}`, body);
      toast.success(reason ? 'Amendment saved' : 'Saved');
      setAmendOpen(false);
      setAmendReason('');
      await qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const finalize = async () => {
    if (dirty) await saveNotes();
    try {
      await api.post(`/visits/${visit.id}/finalize`);
      toast.success('Visit completed');
      await qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const updateRxStatus = async (id: string, status: string) => {
    const reason = status === 'CANCELLED' ? window.prompt('Reason for cancelling this prescription?') ?? undefined : undefined;
    try {
      await api.patch(`/prescriptions/${id}/status`, { status, reason });
      await qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title={fullName(p)}
        description={
          <>
            {p.patientCode} · {age(p.birthDate)} y/o {p.sex === 'FEMALE' ? 'female' : 'male'} · {visit.appointment ? `${visit.appointment.referenceNo} · ${humanize(visit.appointment.type)}` : 'Visit'} ·{' '}
            {formatDateTime(visit.createdAt)}
          </>
        }
        actions={
          <>
            <StatusBadge status={visit.status} />
            <Link href={`/patients/${p.id}`} className="btn-outline btn-sm">
              <History size={14} /> Patient history
            </Link>
            {isDoctor && visit.diagnosis && (
              <>
                <button className="btn-outline btn-sm" onClick={() => setDocOpen('cert')}>
                  <FileSignature size={14} /> Medical certificate
                </button>
                <button className="btn-outline btn-sm" onClick={() => setDocOpen('referral')}>
                  <Send size={14} /> Referral
                </button>
              </>
            )}
            {isDoctor && isOpen && (
              <button className="btn-primary btn-sm" onClick={finalize}>
                <CheckCircle2 size={14} /> Complete visit
              </button>
            )}
          </>
        }
      />

      {allergies.length > 0 && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-brand-300 bg-brand-50 px-4 py-3 text-sm text-brand-900" role="alert">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-brand-700" />
          <span>
            <strong>Allergies:</strong> {allergies.map((a) => `${a.name}${a.details ? ` (${a.details})` : ''}`).join(', ')}
          </span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <div className="space-y-6">
          <section className="card-pad">
            <SectionTitle>Vital signs</SectionTitle>
            <VitalsPanel visitId={visit.id} vitals={visit.vitals} canRecord={isOpen} queryKey={queryKey} />
          </section>
          <section className="card-pad">
            <SectionTitle>Allergies, conditions, medications</SectionTitle>
            <div className="[&>div]:grid-cols-1 [&>div]:md:grid-cols-1">
              <HealthItems patientId={p.id} items={p.healthItems} role={user.role} queryKey={queryKey} />
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card-pad">
            <SectionTitle
              action={
                (isDoctor || (user.role === 'NURSE' && isOpen)) &&
                dirty && (
                  <button className="btn-primary btn-sm" disabled={saving} onClick={() => (isOpen ? saveNotes() : setAmendOpen(true))}>
                    {saving && <Spinner className="text-white" />} {isOpen ? 'Save notes' : 'Save as amendment'}
                  </button>
                )
              }
            >
              Consultation
            </SectionTitle>
            {!isOpen && isDoctor && <p className="mb-3 text-xs text-muted">This visit is finalized. Changes are saved as amendments, and the original text is kept.</p>}
            <div className="space-y-3">
              {NOTE_FIELDS.filter((f) => f.key !== 'internalNotes' || user.role === 'DOCTOR').map((f) => {
                const editable = isDoctor || (user.role === 'NURSE' && isOpen && f.key === 'chiefComplaint');
                return (
                  <div key={f.key}>
                    <label className="label" htmlFor={f.key}>
                      {f.label}
                    </label>
                    <textarea
                      id={f.key}
                      rows={f.rows}
                      className={f.key === 'internalNotes' ? 'input border-dashed bg-brand-50/40' : 'input'}
                      readOnly={!editable}
                      value={notes[f.key]}
                      onChange={(e) => setNotes((n) => ({ ...n, [f.key]: e.target.value }))}
                    />
                  </div>
                );
              })}
            </div>
            {visit.amendments.length > 0 && (
              <details className="mt-4 rounded-xl border border-brand-100 p-3 text-sm">
                <summary className="cursor-pointer font-semibold text-brand-800">Amendment history ({visit.amendments.length})</summary>
                <ul className="mt-2 space-y-2">
                  {visit.amendments.map((a) => (
                    <li key={a.id} className="rounded-lg bg-brand-50/60 p-2">
                      <div className="text-xs text-muted">
                        {formatDateTime(a.createdAt)} · {a.author.firstName} {a.author.lastName} · {humanize(a.field)} · Reason: {a.reason}
                      </div>
                      <div className="mt-1 line-through decoration-brand-400">{a.previousValue || '(empty)'}</div>
                      <div>{a.newValue || '(empty)'}</div>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section className="card-pad">
            <SectionTitle
              action={
                isDoctor && (
                  <button className="btn-secondary btn-sm" onClick={() => setRxOpen(true)}>
                    <Plus size={14} /> Prescribe
                  </button>
                )
              }
            >
              <span className="inline-flex items-center gap-2">
                <Pill size={18} className="text-brand-600" /> Prescriptions
              </span>
            </SectionTitle>
            {visit.prescriptions.length === 0 ? (
              <p className="text-sm text-muted">No prescriptions for this visit.</p>
            ) : (
              <div className="space-y-5">
                {visit.prescriptions.map((rx) => (
                  <div key={rx.id} className="border-b border-brand-50 pb-4 last:border-0 last:pb-0">
                    <PrescriptionItems prescription={{ ...rx, doctor: visit.doctor }} />
                    {isDoctor && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <PrescriptionDownloadButton prescription={rx} className="btn-outline btn-sm" />
                        {rx.status === 'ACTIVE' && (
                          <>
                            <button className="btn-ghost btn-sm" onClick={() => updateRxStatus(rx.id, 'COMPLETED')}>
                              Mark completed
                            </button>
                            <button className="btn-ghost btn-sm text-red-700" onClick={() => updateRxStatus(rx.id, 'CANCELLED')}>
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card-pad">
            <SectionTitle
              action={
                isDoctor && (
                  <button className="btn-secondary btn-sm" onClick={() => setLabOpen(true)}>
                    <Plus size={14} /> Order tests
                  </button>
                )
              }
            >
              <span className="inline-flex items-center gap-2">
                <FlaskConical size={18} className="text-brand-600" /> Lab orders
              </span>
            </SectionTitle>
            {visit.labOrders.length === 0 ? (
              <p className="text-sm text-muted">No lab tests ordered.</p>
            ) : (
              <ul className="divide-y divide-brand-50">
                {visit.labOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span>
                      <span className="font-semibold">{o.labTest.name}</span> <span className="text-muted">· {o.orderNo}</span>
                      {o.values.some((v) => v.isAbnormal) && <span className="badge ml-2 bg-brand-700 text-white">Abnormal</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusBadge status={o.status} />
                      <Link href={`/lab/${o.id}`} className="link text-xs">
                        Open
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <PrescriptionForm visitId={visit.id} open={rxOpen} onClose={() => setRxOpen(false)} queryKey={queryKey} />
      <LabOrderModal visitId={visit.id} open={labOpen} onClose={() => setLabOpen(false)} queryKey={queryKey} />

      <Modal open={amendOpen} onClose={() => setAmendOpen(false)} title="Amend finalized record">
        <p className="text-sm text-muted">The original text is kept in the amendment history together with your name and reason.</p>
        <label className="label mt-4" htmlFor="amend-reason">Reason for the amendment</label>
        <input id="amend-reason" className="input" value={amendReason} onChange={(e) => setAmendReason(e.target.value)} />
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => setAmendOpen(false)}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!amendReason.trim() || saving} onClick={() => saveNotes(amendReason)}>
            Save amendment
          </button>
        </div>
      </Modal>

      {clinic && <LetterModal kind={docOpen} visit={visit} clinic={clinic.clinic} onClose={() => setDocOpen(null)} />}
    </>
  );
}

/** Doctors order tests from the configurable catalog (FR-7.1). */
function LabOrderModal({ visitId, open, onClose, queryKey }: { visitId: string; open: boolean; onClose: () => void; queryKey: unknown[] }) {
  const qc = useQueryClient();
  const { data: tests } = useQuery({
    queryKey: ['lab-tests'],
    enabled: open,
    queryFn: async () => (await api.get<LabTest[]>('/lab-tests')).data,
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/lab-orders', { visitId, labTestIds: selected, clinicalNotes: notes || undefined });
      toast.success('Tests ordered');
      setSelected([]);
      setNotes('');
      await qc.invalidateQueries({ queryKey });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const categories = [...new Set((tests ?? []).map((t) => t.category ?? 'Other'))];
  return (
    <Modal open={open} onClose={onClose} title="Order lab tests" wide>
      <div className="space-y-4">
        {categories.map((c) => (
          <fieldset key={c}>
            <legend className="mb-2 text-sm font-bold text-brand-800">{c}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {tests
                ?.filter((t) => (t.category ?? 'Other') === c)
                .map((t) => (
                  <label key={t.id} className="flex items-start gap-2.5 rounded-xl border border-brand-100 p-3 text-sm hover:bg-brand-50/50">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-brand-700"
                      checked={selected.includes(t.id)}
                      onChange={(e) => setSelected((s) => (e.target.checked ? [...s, t.id] : s.filter((x) => x !== t.id)))}
                    />
                    <span>
                      <span className="font-semibold">{t.name}</span> <span className="text-muted">({t.code})</span>
                      {t.isSensitive && <span className="badge ml-1 bg-amber-50 text-amber-800 ring-1 ring-amber-200">Sensitive</span>}
                      {t.specimenType && <span className="block text-xs text-muted">{t.specimenType}</span>}
                    </span>
                  </label>
                ))}
            </div>
          </fieldset>
        ))}
        <div>
          <label className="label" htmlFor="lab-notes">Clinical notes for the lab <span className="font-normal text-muted">(optional)</span></label>
          <input id="lab-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <button className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={!selected.length || busy} onClick={submit}>
            {busy && <Spinner className="text-white" />} Order {selected.length || ''} test{selected.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Medical certificate and referral letter as PDF (FR-5.6). */
function LetterModal({ kind, visit, clinic, onClose }: { kind: 'cert' | 'referral' | null; visit: Visit; clinic: import('@/types').ClinicProfile; onClose: () => void }) {
  const [remarks, setRemarks] = useState('');
  const [restDays, setRestDays] = useState('');
  const [referTo, setReferTo] = useState('');
  const [reason, setReason] = useState('');
  if (!kind) return null;
  const generate = async () => {
    if (kind === 'cert') await medicalCertificatePdf(visit, clinic, { remarks, restDays: restDays ? Number(restDays) : undefined });
    else await referralLetterPdf(visit, clinic, { referTo, reason });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={kind === 'cert' ? 'Medical certificate' : 'Referral letter'}>
      <div className="space-y-3">
        {kind === 'cert' ? (
          <>
            <div>
              <label className="label" htmlFor="rest">Days of rest <span className="font-normal text-muted">(optional)</span></label>
              <input id="rest" type="number" min={0} className="input" value={restDays} onChange={(e) => setRestDays(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="remarks">Remarks <span className="font-normal text-muted">(optional)</span></label>
              <textarea id="remarks" className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="label" htmlFor="referTo">Refer to</label>
              <input id="referTo" className="input" placeholder="e.g. Dr. Ana Lim, Cardiology, St. Luke's Medical Center" value={referTo} onChange={(e) => setReferTo(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="ref-reason">Reason for referral</label>
              <textarea id="ref-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={kind === 'referral' && (!referTo || !reason)} onClick={generate}>
            Generate PDF
          </button>
        </div>
      </div>
    </Modal>
  );
}
