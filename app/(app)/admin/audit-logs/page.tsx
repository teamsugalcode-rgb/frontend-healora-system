'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileClock } from 'lucide-react';
import { useDebounced } from '@/components/patient-search';
import { EmptyState, Loading, PageHeader, Pagination } from '@/components/ui';
import { api } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { formatDateTime, ROLE_LABELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Page, Role } from '@/types';

interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  patientId: string | null;
  details: unknown;
  ipAddress: string | null;
  createdAt: string;
  user: { id: string; email: string; firstName: string; lastName: string; role: Role } | null;
}

const ACTIONS = ['VIEW', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGIN_FAILED', 'LOGOUT', 'ACCESS_DENIED', 'RELEASE', 'RESULT', 'DOWNLOAD', 'EXPORT', 'UPLOAD'];
const ALERT = new Set(['ACCESS_DENIED', 'LOGIN_FAILED', 'ACCOUNT_LOCKED']);

export default function AuditLogsPage() {
  useRequireRole(['ADMIN']);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  useEffect(() => setPage(1), [q, action, from, to]);

  const { data, isLoading } = useQuery({
    queryKey: ['audit', q, action, from, to, page],
    queryFn: async () =>
      (
        await api.get<Page<AuditEntry>>('/audit-logs', {
          params: {
            search: q || undefined,
            action: action || undefined,
            from: from ? `${from}T00:00:00+08:00` : undefined,
            to: to ? `${to}T23:59:59+08:00` : undefined,
            page,
            pageSize: 50,
          },
        })
      ).data,
  });

  return (
    <>
      <PageHeader title="Audit log" description="Every access to patient records, sign-in, and change. Entries cannot be edited or deleted." />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_12rem_10rem_10rem]">
        <input className="input" placeholder="Search user email, entity, or record ID" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search audit log" />
        <select className="input" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Action">
          <option value="">All actions</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>{a.replace('_', ' ').toLowerCase()}</option>
          ))}
        </select>
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.items.length ? (
          <EmptyState icon={<FileClock size={22} />} title="No entries" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Record</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id} className={cn(ALERT.has(e.action) && 'bg-red-50/60')}>
                    <td className="whitespace-nowrap text-xs">{formatDateTime(e.createdAt)}</td>
                    <td>
                      {e.user ? (
                        <>
                          {e.user.firstName} {e.user.lastName}
                          <span className="block text-xs text-muted">{ROLE_LABELS[e.user.role]} · {e.user.email}</span>
                        </>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>
                      <span className={cn('badge', ALERT.has(e.action) ? 'bg-red-100 text-red-800' : 'bg-brand-50 text-brand-800')}>{e.action}</span>
                    </td>
                    <td>
                      {e.entity}
                      {e.entityId && <span className="block font-mono text-[11px] text-muted">{e.entityId.slice(0, 8)}…</span>}
                    </td>
                    <td className="max-w-xs truncate font-mono text-[11px] text-muted" title={e.details ? JSON.stringify(e.details) : ''}>
                      {e.details ? JSON.stringify(e.details) : '—'}
                    </td>
                    <td className="text-xs text-muted">{e.ipAddress ?? '—'}</td>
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
