'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { PrescriptionDownloadButton, PrescriptionItems } from '@/components/prescription-view';
import { Loading, Notice, PageHeader } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import type { Prescription } from '@/types';

export default function PrescriptionDetailPage({ params }: { params: { id: string } }) {
  useRequireRole(['PATIENT']);
  const { data, isLoading, error } = useQuery({
    queryKey: ['prescription', params.id],
    queryFn: async () => (await api.get<Prescription>(`/prescriptions/${params.id}`)).data,
  });

  return (
    <>
      <Link href="/portal/prescriptions" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">
        <ArrowLeft size={16} /> All prescriptions
      </Link>
      <PageHeader title="Prescription" actions={data && <PrescriptionDownloadButton prescription={data} className="btn-primary" />} />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : data ? (
        <div className="card-pad">
          <PrescriptionItems prescription={data} />
          <p className="mt-5 text-xs text-muted">
            Downloaded copies carry a unique reference code and a QR code that pharmacies can scan to check the prescription is genuine.
          </p>
        </div>
      ) : null}
    </>
  );
}
