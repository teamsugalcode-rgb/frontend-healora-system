'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Pill } from 'lucide-react';
import { EmptyState, Loading, PageHeader, Pagination, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { Page, Prescription } from '@/types';

/** UC-2: current and past prescriptions, newest first (FR-6.4). */
export default function MyPrescriptionsPage() {
  useRequireRole(['PATIENT']);
  const t = useT();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['prescriptions', 'mine', page],
    queryFn: async () => (await api.get<Page<Prescription>>('/prescriptions', { params: { page, pageSize: 10 } })).data,
  });

  return (
    <>
      <PageHeader title={t('nav.prescriptions')} description="Prescriptions issued by your Healora doctors." />
      {isLoading ? (
        <Loading />
      ) : !data?.items.length ? (
        <div className="card">
          <EmptyState icon={<Pill size={22} />} title="No prescriptions yet">
            Prescriptions your doctor issues will appear here.
          </EmptyState>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-brand-50">
            {data.items.map((rx) => (
              <li key={rx.id}>
                <Link href={`/portal/prescriptions/${rx.id}`} className="flex flex-col gap-2 px-5 py-4 hover:bg-brand-50/50 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{rx.items.map((i) => i.genericName).join(', ')}</span>
                      <StatusBadge status={rx.status} />
                    </div>
                    <p className="text-sm text-muted">
                      {formatDate(rx.issuedAt)} · {doctorName(rx.doctor)} · {rx.doctor.specialty}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-brand-700">{rx.referenceCode}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
