'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Building2, FlaskConical } from 'lucide-react';
import { EmptyState, Loading, PageHeader, Pagination } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { LabOrder, Page } from '@/types';

/** Released lab results only — nothing is visible before the doctor releases it (business rule 4). */
export default function MyLabResultsPage() {
  useRequireRole(['PATIENT']);
  const t = useT();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['lab-orders', 'mine', page],
    queryFn: async () => (await api.get<Page<LabOrder>>('/lab-orders', { params: { page, pageSize: 10 } })).data,
  });

  return (
    <>
      <PageHeader title={t('nav.labResults')} description="Results appear here after your doctor reviews and releases them." />
      {isLoading ? (
        <Loading />
      ) : !data?.items.length ? (
        <div className="card">
          <EmptyState icon={<FlaskConical size={22} />} title="No released results yet">
            We will notify you when a new result is available.
          </EmptyState>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-brand-50">
            {data.items.map((o) => {
              const abnormal = o.values.filter((v) => v.isAbnormal).length;
              return (
                <li key={o.id}>
                  <Link href={`/portal/lab-results/${o.id}`} className="flex flex-col gap-2 px-5 py-4 hover:bg-brand-50/50 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-semibold">{o.labTest.name}</div>
                      <p className="text-sm text-muted">
                        Released {formatDate(o.releasedAt)} · Requested by {doctorName(o.doctor)}
                      </p>
                    </div>
                    {o.inClinicOnly ? (
                      <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">
                        <Building2 size={12} /> Available at the clinic
                      </span>
                    ) : abnormal ? (
                      <span className="badge bg-brand-700 text-white">
                        <AlertTriangle size={12} /> {abnormal} outside range
                      </span>
                    ) : (
                      <span className="badge bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200">Within range</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
        </div>
      )}
    </>
  );
}
