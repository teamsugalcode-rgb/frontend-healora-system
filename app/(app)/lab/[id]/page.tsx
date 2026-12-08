'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, FileUp, Plus, Send, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { LabValuesTable } from '@/components/lab-values';
import { Loading, Notice, PageHeader, SectionTitle, Spinner, StatusBadge } from '@/components/ui';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { labResultPdf } from '@/lib/pdf';
import { useClinic } from '@/lib/queries';
import { age, doctorName, formatDateOnly, formatDateTime, fullName } from '@/lib/format';
import type { LabOrder } from '@/types';

interface Row {
  parameterName: string;
  value: string;
  unit: string;
  refLow: string;
  refHigh: string;
  refText: string;
}

const num = (s: string) => (s.trim() === '' ? undefined : Number(s));

export default function LabOrderPage({ params }: { params: { id: string } }) {
  const { user } = useRequireRole(['LAB_STAFF', 'DOCTOR', 'NURSE']);
  const qc = useQueryClient();
  const { data: clinic } = useClinic();
  const queryKey = ['lab-order', params.id];
  const { data: order, isLoading, error } = useQuery({
    queryKey,
    queryFn: async () => (await api.get<LabOrder>(`/lab-orders/${params.id}`)).data,
  });
  const [busy, setBusy] = useState<string | null>(null);

  // Write endpoints return the raw order (without hasFile), so refetch the viewer shape.
  const refresh = () => {
    void qc.invalidateQueries({ queryKey });
    void qc.invalidateQueries({ queryKey: ['lab-orders'] });
  };

  if (isLoading) return <Loading />;
  if (error || !order || !user) return <Notice tone="error">{errorMessage(error)}</Notice>;

  const setStatus = async (status: string) => {
    if (status === 'CANCELLED' && !window.confirm('Cancel this lab order?')) return;
    setBusy(status);
    try {
      await api.patch(`/lab-orders/${order.id}/status`, { status });
      toast.success('Status updated');
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const isLab = user.role === 'LAB_STAFF';
  const isDoctor = user.role === 'DOCTOR';
  const editable = ['ORDERED', 'SPECIMEN_COLLECTED', 'IN_PROGRESS', 'RESULTED'].includes(order.status);

  return (
    <>
      <Link href="/lab" className="link mb-3 inline-flex items-center gap-1 text-sm">
        <ArrowLeft size={14} /> Back to lab
      </Link>
      <PageHeader
        title={`${order.labTest.name}`}
        description={
          <>
            <span className="font-mono">{order.orderNo}</span> · {fullName(order.patient)} ({order.patient.patientCode}, {age(order.patient.birthDate)} y/o) · ordered by {doctorName(order.doctor)}
          </>
        }
        actions={
          <>
            <StatusBadge status={order.status} />
            {isLab && order.status === 'ORDERED' && (
              <button className="btn-secondary btn-sm" disabled={!!busy} onClick={() => setStatus('SPECIMEN_COLLECTED')}>
                {busy === 'SPECIMEN_COLLECTED' && <Spinner />} Specimen collected
              </button>
            )}
            {isLab && order.status === 'SPECIMEN_COLLECTED' && (
              <button className="btn-secondary btn-sm" disabled={!!busy} onClick={() => setStatus('IN_PROGRESS')}>
                {busy === 'IN_PROGRESS' && <Spinner />} Start processing
              </button>
            )}
            {(isLab || (isDoctor && order.doctor.id === user.doctorId)) && ['ORDERED', 'SPECIMEN_COLLECTED', 'IN_PROGRESS'].includes(order.status) && (
              <button className="btn-ghost btn-sm text-red-700" disabled={!!busy} onClick={() => setStatus('CANCELLED')}>
                <X size={14} /> Cancel order
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {isLab && editable ? (
            <ResultEntry order={order} onSaved={refresh} />
          ) : (
            <section className="card-pad">
              <SectionTitle
                action={
                  clinic &&
                  order.values.length > 0 && (
                    <button className="btn-outline btn-sm" onClick={() => labResultPdf(order, clinic.clinic)}>
                      <Download size={14} /> PDF
                    </button>
                  )
                }
              >
                Results
              </SectionTitle>
              {['ORDERED', 'SPECIMEN_COLLECTED', 'IN_PROGRESS', 'CANCELLED'].includes(order.status) ? (
                <p className="text-sm text-muted">No results yet.</p>
              ) : (
                <LabValuesTable values={order.values} />
              )}
              {order.remarks && <p className="mt-3 text-sm"><span className="text-muted">Lab remarks:</span> {order.remarks}</p>}
              {order.interpretation && <p className="mt-2 text-sm"><span className="text-muted">Doctor&apos;s interpretation:</span> {order.interpretation}</p>}
            </section>
          )}

          {isDoctor && order.status === 'RESULTED' && <ReleasePanel order={order} onReleased={refresh} />}
        </div>

        <aside className="space-y-6">
          <section className="card-pad text-sm">
            <SectionTitle>Order details</SectionTitle>
            <dl className="space-y-2.5">
              {[
                ['Specimen', order.labTest.specimenType ?? '—'],
                ['Ordered', formatDateTime(order.createdAt)],
                ['Specimen collected', formatDateTime(order.specimenCollectedAt)],
                ['Resulted', order.resultedAt ? `${formatDateTime(order.resultedAt)}${order.resultedBy ? ` · ${order.resultedBy.firstName} ${order.resultedBy.lastName}` : ''}` : '—'],
                ['Released', order.releasedAt ? `${formatDateTime(order.releasedAt)}${order.releasedBy ? ` · ${order.releasedBy.firstName} ${order.releasedBy.lastName}` : ''}` : '—'],
                ['Patient birthdate', formatDateOnly(order.patient.birthDate)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {order.clinicalNotes && (
              <p className="mt-3 rounded-xl bg-brand-50 p-3"><span className="font-semibold">Clinical notes:</span> {order.clinicalNotes}</p>
            )}
            {order.labTest.isSensitive && (
              <div className="mt-3">
                <Notice tone="warn">Sensitive test. {order.status === 'RELEASED' ? (order.inClinicOnly ? 'Released for in-clinic discussion only.' : 'Released online.') : 'The doctor decides whether it can be viewed online.'}</Notice>
              </div>
            )}
          </section>
          <section className="card-pad text-sm">
            <SectionTitle>Attached report</SectionTitle>
            {order.hasFile ? (
              <button className="btn-outline btn-sm" onClick={() => downloadFile(`/lab-orders/${order.id}/file`, order.fileName ?? order.orderNo).catch((e) => toast.error(errorMessage(e)))}>
                <Download size={14} /> {order.fileName ?? 'Download'}
              </button>
            ) : (
              <p className="text-muted">No file attached.</p>
            )}
            {isLab && editable && <FileUpload orderId={order.id} onUploaded={refresh} />}
          </section>
        </aside>
      </div>
    </>
  );
}

function ResultEntry({ order, onSaved }: { order: LabOrder; onSaved: (o?: LabOrder) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromValues = order.values.map((v) => ({
      parameterName: v.parameterName,
      value: v.value,
      unit: v.unit ?? '',
      refLow: v.refLow?.toString() ?? '',
      refHigh: v.refHigh?.toString() ?? '',
      refText: v.refText ?? '',
    }));
    const fromCatalog = order.labTest.parameters.map((p) => ({
      parameterName: p.name,
      value: '',
      unit: p.unit ?? '',
      refLow: p.refLow?.toString() ?? '',
      refHigh: p.refHigh?.toString() ?? '',
      refText: p.refText ?? '',
    }));
    setRows(fromValues.length ? fromValues : fromCatalog);
    setRemarks(order.remarks ?? '');
  }, [order]);

  const set = (i: number, k: keyof Row, v: string) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const filled = rows.filter((r) => r.parameterName.trim() && r.value.trim());
    if (!filled.length && !order.hasFile) {
      toast.error('Enter at least one value or upload a report.');
      return;
    }
    setBusy(true);
    try {
      const { data } = await api.put<LabOrder>(`/lab-orders/${order.id}/results`, {
        values: filled.map((r) => ({
          parameterName: r.parameterName,
          value: r.value,
          unit: r.unit || undefined,
          refLow: num(r.refLow),
          refHigh: num(r.refHigh),
          refText: r.refText || undefined,
        })),
        remarks: remarks || undefined,
      });
      toast.success(data.status === 'RELEASED' ? 'Results saved and released automatically' : 'Results saved. The doctor was notified.');
      onSaved(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="card-pad">
      <SectionTitle
        action={
          <button type="button" className="btn-ghost btn-sm" onClick={() => setRows((rs) => [...rs, { parameterName: '', value: '', unit: '', refLow: '', refHigh: '', refText: '' }])}>
            <Plus size={14} /> Add row
          </button>
        }
      >
        Enter results
      </SectionTitle>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Result</th>
              <th>Unit</th>
              <th>Low</th>
              <th>High</th>
              <th>Ref. text</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const v = Number(r.value);
              const out = r.value.trim() !== '' && !Number.isNaN(v) && ((r.refLow !== '' && v < Number(r.refLow)) || (r.refHigh !== '' && v > Number(r.refHigh)));
              return (
                <tr key={i}>
                  <td><input className="input min-w-[9rem] py-1.5" value={r.parameterName} onChange={(e) => set(i, 'parameterName', e.target.value)} aria-label="Parameter" /></td>
                  <td><input className={`input w-28 py-1.5 ${out ? 'border-red-400 bg-red-50 font-semibold text-red-800' : ''}`} value={r.value} onChange={(e) => set(i, 'value', e.target.value)} aria-label={`${r.parameterName} result`} /></td>
                  <td><input className="input w-24 py-1.5" value={r.unit} onChange={(e) => set(i, 'unit', e.target.value)} aria-label="Unit" /></td>
                  <td><input className="input w-20 py-1.5" inputMode="decimal" value={r.refLow} onChange={(e) => set(i, 'refLow', e.target.value)} aria-label="Reference low" /></td>
                  <td><input className="input w-20 py-1.5" inputMode="decimal" value={r.refHigh} onChange={(e) => set(i, 'refHigh', e.target.value)} aria-label="Reference high" /></td>
                  <td><input className="input w-28 py-1.5" value={r.refText} onChange={(e) => set(i, 'refText', e.target.value)} aria-label="Reference text" /></td>
                  <td>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label="Remove row">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hint mt-2">Values outside the reference range are highlighted and flagged automatically.</p>
      <div className="mt-4">
        <label className="label" htmlFor="remarks">Remarks</label>
        <textarea id="remarks" className="input min-h-[70px]" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </div>
      <div className="mt-4 flex justify-end">
        <button className="btn-primary" disabled={busy}>
          {busy && <Spinner className="text-white" />} Save results
        </button>
      </div>
    </form>
  );
}

function FileUpload({ orderId, onUploaded }: { orderId: string; onUploaded: (o?: LabOrder) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast.error('The file is larger than 10 MB.');
      return;
    }
    const form = new FormData();
    form.append('file', file);
    setBusy(true);
    try {
      const { data } = await api.post<LabOrder>(`/lab-orders/${orderId}/file`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Report uploaded');
      onUploaded(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="mt-4">
      <input ref={input} type="file" accept="application/pdf,image/png,image/jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Spinner /> : <FileUp size={14} />} Upload PDF / image
      </button>
      <p className="hint">PDF, JPG, or PNG up to 10 MB. Stored encrypted.</p>
    </div>
  );
}

function ReleasePanel({ order, onReleased }: { order: LabOrder; onReleased: (o?: LabOrder) => void }) {
  const [interpretation, setInterpretation] = useState('');
  const [allowOnline, setAllowOnline] = useState(false);
  const [busy, setBusy] = useState(false);

  const release = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<LabOrder>(`/lab-orders/${order.id}/release`, { interpretation: interpretation || undefined, allowOnline });
      toast.success('Result released. The patient was notified.');
      onReleased(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-pad border-brand-300">
      <SectionTitle>Review and release</SectionTitle>
      <label className="label" htmlFor="interp">Interpretation for the patient (optional)</label>
      <textarea id="interp" className="input min-h-[90px]" value={interpretation} onChange={(e) => setInterpretation(e.target.value)} placeholder="e.g. Mild anemia. Please return for follow-up in 2 weeks." />
      {order.labTest.isSensitive && (
        <label className="mt-3 flex items-start gap-2.5 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={allowOnline} onChange={(e) => setAllowOnline(e.target.checked)} />
          Allow the patient to view this sensitive result online. If unchecked, the patient is told to see the doctor at the clinic.
        </label>
      )}
      <div className="mt-4 flex justify-end">
        <button className="btn-primary" disabled={busy} onClick={release}>
          {busy ? <Spinner className="text-white" /> : <Send size={15} />} Release to patient
        </button>
      </div>
    </section>
  );
}
