'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Vitals } from '@/types';

const FIELDS = [
  { key: 'bpSystolic', label: 'BP systolic', unit: 'mmHg', step: '1' },
  { key: 'bpDiastolic', label: 'BP diastolic', unit: 'mmHg', step: '1' },
  { key: 'temperatureC', label: 'Temperature', unit: '°C', step: '0.1' },
  { key: 'pulseRate', label: 'Pulse', unit: 'bpm', step: '1' },
  { key: 'respiratoryRate', label: 'Resp. rate', unit: '/min', step: '1' },
  { key: 'weightKg', label: 'Weight', unit: 'kg', step: '0.1' },
  { key: 'heightCm', label: 'Height', unit: 'cm', step: '0.1' },
] as const;

/** Vital signs per visit; BMI is computed by the server (FR-5.1). */
export function VitalsPanel({ visitId, vitals, canRecord, queryKey }: { visitId: string; vitals: Vitals[]; canRecord: boolean; queryKey: unknown[] }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(vitals.length === 0 && canRecord);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== '').map(([k, v]) => [k, k === 'notes' ? v : Number(v)]));
    if (!Object.keys(body).length) return toast.error('Enter at least one vital sign');
    setBusy(true);
    try {
      await api.post(`/visits/${visitId}/vitals`, body);
      toast.success('Vitals recorded');
      setForm({});
      setOpen(false);
      await qc.invalidateQueries({ queryKey });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {vitals.length === 0 && !open && <p className="text-sm text-muted">No vitals recorded yet.</p>}
      <div className="space-y-3">
        {vitals.map((v) => (
          <div key={v.id} className="rounded-xl border border-brand-100 p-3">
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-4">
              <Stat label="BP" value={v.bpSystolic && v.bpDiastolic ? `${v.bpSystolic}/${v.bpDiastolic}` : null} unit="mmHg" />
              <Stat label="Temp" value={v.temperatureC} unit="°C" />
              <Stat label="Pulse" value={v.pulseRate} unit="bpm" />
              <Stat label="RR" value={v.respiratoryRate} unit="/min" />
              <Stat label="Weight" value={v.weightKg} unit="kg" />
              <Stat label="Height" value={v.heightCm} unit="cm" />
              <Stat label="BMI" value={v.bmi} unit="" />
            </div>
            {v.notes && <p className="mt-1.5 text-xs text-muted">{v.notes}</p>}
            <p className="mt-1.5 text-xs text-muted">
              {formatDateTime(v.recordedAt)} · {v.recordedBy?.firstName} {v.recordedBy?.lastName}
            </p>
          </div>
        ))}
      </div>
      {canRecord &&
        (open ? (
          <form onSubmit={save} className="mt-3 rounded-xl bg-brand-50/60 p-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label className="label text-xs" htmlFor={`v-${f.key}`}>
                    {f.label} <span className="font-normal text-muted">({f.unit})</span>
                  </label>
                  <input
                    id={`v-${f.key}`}
                    type="number"
                    inputMode="decimal"
                    step={f.step}
                    className="input py-2"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
              <div className="col-span-2 sm:col-span-1">
                <label className="label text-xs" htmlFor="v-notes">Notes</label>
                <input id="v-notes" className="input py-2" value={form.notes ?? ''} onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))} />
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary btn-sm" disabled={busy}>
                {busy && <Spinner className="text-white" />} Save vitals
              </button>
            </div>
          </form>
        ) : (
          <button className="btn-outline btn-sm mt-3" onClick={() => setOpen(true)}>
            Record vitals
          </button>
        ))}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: number | string | null; unit: string }) {
  return (
    <div>
      <span className="text-xs text-muted">{label} </span>
      <span className="font-semibold">{value ?? '—'}</span>
      {value !== null && unit && <span className="text-xs text-muted"> {unit}</span>}
    </div>
  );
}
