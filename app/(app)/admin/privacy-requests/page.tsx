'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { EmptyState, Loading, Modal, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { formatDateTime, humanize } from '@/lib/format';

interface PrivacyRequest {
  id: string;
  type: 'DATA_COPY' | 'CORRECTION' | 'WITHDRAW_CONSENT';
  details: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';
  response: string | null;
  resolvedAt: string | null;
  createdAt: string;
  patient: { id: string; patientCode: string; firstName: string; lastName: string };
}

const TYPE_HELP: Record<PrivacyRequest['type'], string> = {
  DATA_COPY: 'The patient can also download their data from the portal at any time.',
  CORRECTION: 'Ask the front desk to correct the record, then resolve this request.',
  WITHDRAW_CONSENT: 'Resolving this marks consent as withdrawn on the patient record.',
};

export default function PrivacyRequestsPage() {
  useRequireRole(['ADMIN']);
  const [status, setStatus] = useState('OPEN');
  const [handling, setHandling] = useState<PrivacyRequest | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['privacy-requests', status],
    queryFn: async () => (await api.get<PrivacyRequest[]>('/privacy-requests', { params: { status: status || undefined } })).data,
  });

  return (
    <>
      <PageHeader
        title="Data privacy requests"
        description="Requests under the Data Privacy Act (RA 10173): copies of data, corrections, and consent withdrawal."
        actions={
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All</option>
            {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'].map((s) => (
              <option key={s} value={s}>{humanize(s)}</option>
            ))}
          </select>
        }
      />
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.length ? (
          <EmptyState icon={<ShieldCheck size={22} />} title="No requests" />
        ) : (
          <ul className="divide-y divide-brand-50">
            {data.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">
                    {humanize(r.type)} · <Link href={`/patients/${r.patient.id}`} className="link">{r.patient.firstName} {r.patient.lastName}</Link>{' '}
                    <span className="text-xs text-muted">{r.patient.patientCode}</span>
                  </p>
                  {r.details && <p className="mt-0.5 text-sm">{r.details}</p>}
                  {r.response && <p className="mt-0.5 text-sm text-muted">Response: {r.response}</p>}
                  <p className="mt-0.5 text-xs text-muted">Submitted {formatDateTime(r.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  {(r.status === 'OPEN' || r.status === 'IN_PROGRESS') && (
                    <button className="btn-secondary btn-sm" onClick={() => setHandling(r)}>Handle</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {handling && <HandleModal request={handling} onClose={() => setHandling(null)} />}
    </>
  );
}

function HandleModal({ request, onClose }: { request: PrivacyRequest; onClose: () => void }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<PrivacyRequest['status']>(request.status === 'OPEN' ? 'IN_PROGRESS' : 'RESOLVED');
  const [response, setResponse] = useState(request.response ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/privacy-requests/${request.id}`, { status, response: response || undefined });
      toast.success('Request updated. The patient was notified.');
      void qc.invalidateQueries({ queryKey: ['privacy-requests'] });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={humanize(request.type)}>
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-900">{TYPE_HELP[request.type]}</p>
        <div>
          <label className="label" htmlFor="pr-status">Status</label>
          <select id="pr-status" className="input" value={status} onChange={(e) => setStatus(e.target.value as PrivacyRequest['status'])}>
            <option value="IN_PROGRESS">In progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pr-response">Response to the patient</label>
          <textarea id="pr-response" className="input min-h-[90px]" value={response} onChange={(e) => setResponse(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy && <Spinner className="text-white" />} Save</button>
        </div>
      </form>
    </Modal>
  );
}
