'use client';

import { useState } from 'react';
import { Download, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import { StatusBadge, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { prescriptionPdf } from '@/lib/pdf';
import { doctorName, formatDateTime } from '@/lib/format';
import type { Prescription } from '@/types';

export async function downloadPrescription(id: string) {
  const { data } = await api.post<Prescription>(`/prescriptions/${id}/download`);
  await prescriptionPdf(data);
}

export function PrescriptionDownloadButton({ prescription, className }: { prescription: Pick<Prescription, 'id' | 'downloadAllowed'>; className?: string }) {
  const [busy, setBusy] = useState(false);
  if (prescription.downloadAllowed === false) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
        <Lock size={14} /> Released at the clinic only
      </span>
    );
  }
  return (
    <button
      className={className ?? 'btn-primary btn-sm'}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadPrescription(prescription.id);
        } catch (err) {
          toast.error(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner className="text-current" /> : <Download size={14} />} Download PDF
    </button>
  );
}

export function PrescriptionItems({ prescription }: { prescription: Prescription }) {
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-mono font-semibold text-brand-800">{prescription.referenceCode}</span>
        <StatusBadge status={prescription.status} />
        {prescription.isControlled && <span className="badge bg-amber-50 text-amber-800 ring-1 ring-amber-200">Controlled</span>}
        <span className="text-muted">
          {formatDateTime(prescription.issuedAt)} · {doctorName(prescription.doctor)}
        </span>
      </div>
      <ul className="space-y-2">
        {prescription.items.map((it, i) => (
          <li key={it.id ?? i} className="rounded-xl border border-brand-100 bg-brand-50/40 p-3">
            <div className="font-semibold">
              {it.genericName}
              {it.brandName && <span className="font-normal text-muted"> ({it.brandName})</span>} — {it.dosage}
            </div>
            <div className="text-sm text-ink/80">
              {it.frequency} for {it.duration} · Qty {it.quantity}
            </div>
            {it.instructions && <div className="mt-0.5 text-sm text-muted">{it.instructions}</div>}
          </li>
        ))}
      </ul>
      {prescription.notes && <p className="mt-3 text-sm text-muted">Notes: {prescription.notes}</p>}
      {prescription.statusReason && <p className="mt-1 text-xs text-muted">Status note: {prescription.statusReason}</p>}
    </div>
  );
}
