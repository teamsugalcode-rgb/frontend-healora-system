'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { EmptyState, Loading, PageHeader, Pagination, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatDateTime, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LabOrder, Page } from '@/types';

const TABS = {
  LAB_STAFF: [
    { key: 'todo', label: 'To do', status: 'ORDERED,SPECIMEN_COLLECTED,IN_PROGRESS' },
    { key: 'resulted', label: 'Awaiting release', status: 'RESULTED' },
    { key: 'released', label: 'Released', status: 'RELEASED' },
    { key: 'all', label: 'All', status: '' },
  ],
  DOCTOR: [
    { key: 'review', label: 'To review', status: 'RESULTED' },
    { key: 'pending', label: 'Pending', status: 'ORDERED,SPECIMEN_COLLECTED,IN_PROGRESS' },
    { key: 'released', label: 'Released', status: 'RELEASED' },
    { key: 'all', label: 'All', status: '' },
  ],
} as const;

function LabList() {
  const { user } = useRequireRole(['LAB_STAFF', 'DOCTOR']);
  const params = useSearchParams();
  const tabs = user?.role === 'DOCTOR' ? TABS.DOCTOR : TABS.LAB_STAFF;
  const [tab, setTab] = useState<string>(params.get('view') ?? tabs[0].key);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  useEffect(() => {
    if (!tabs.some((t) => t.key === tab)) setTab(tabs[0].key);
  }, [tabs, tab]);
  useEffect(() => setPage(1), [tab, search]);

  const status = tabs.find((t) => t.key === tab)?.status ?? '';
  const { data, isLoading } = useQuery({
    queryKey: ['lab-orders', user?.role, status, page, search],
    enabled: !!user,
    queryFn: async () =>
      (
        await api.get<Page<LabOrder>>('/lab-orders', {
          params: { status: status || undefined, page, pageSize: 20, search: search || undefined, mine: user?.role === 'DOCTOR' ? 'true' : undefined },
        })
      ).data,
  });

  return (
    <>
      <PageHeader title={user?.role === 'DOCTOR' ? 'Lab results' : 'Lab worklist'} description={user?.role === 'DOCTOR' ? 'Review results for your patients and release them to the portal.' : 'Collect specimens, enter results, and upload reports.'} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-2xl bg-brand-50 p-1" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn('rounded-xl px-3.5 py-1.5 text-sm font-semibold', tab === t.key ? 'bg-white text-brand-800 shadow-sm' : 'text-muted hover:text-brand-800')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input className="input sm:max-w-xs" placeholder="Search order no. or patient" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search lab orders" />
      </div>
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.items.length ? (
          <EmptyState icon={<FlaskConical size={22} />} title="Nothing here" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Test</th>
                  <th>Patient</th>
                  <th>Ordered by</th>
                  <th>Ordered</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/lab/${o.id}`} className="font-mono text-xs font-semibold text-brand-800 hover:underline">
                        {o.orderNo}
                      </Link>
                    </td>
                    <td>
                      {o.labTest.name}
                      {o.labTest.isSensitive && <span className="badge ml-1.5 bg-amber-50 text-amber-800 ring-1 ring-amber-200">Sensitive</span>}
                    </td>
                    <td>
                      {fullName(o.patient)} <span className="text-xs text-muted">{o.patient.patientCode}</span>
                    </td>
                    <td>{doctorName(o.doctor)}</td>
                    <td className="whitespace-nowrap">{formatDateTime(o.createdAt)}</td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />}
      </div>
    </>
  );
}

export default function LabPage() {
  return (
    <Suspense>
      <LabList />
    </Suspense>
  );
}
