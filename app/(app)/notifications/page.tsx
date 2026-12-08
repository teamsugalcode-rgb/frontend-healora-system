'use client';

import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState, Loading, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { NotificationItem } from '@/types';

/** In-app notification center (FR-8.4). */
export default function NotificationsPage() {
  const t = useT();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: async () => (await api.get<NotificationItem[]>('/notifications')).data,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const markAll = async () => {
    await api.patch('/notifications/read-all');
    await refresh();
  };
  const markOne = async (n: NotificationItem) => {
    if (!n.readAt) {
      await api.patch(`/notifications/${n.id}/read`);
      await refresh();
    }
  };

  return (
    <>
      <PageHeader
        title={t('nav.notifications')}
        actions={
          data?.some((n) => !n.readAt) && (
            <button className="btn-outline" onClick={markAll}>
              <CheckCheck size={16} /> Mark all as read
            </button>
          )
        }
      />
      {isLoading ? (
        <Loading />
      ) : !data?.length ? (
        <div className="card">
          <EmptyState icon={<Bell size={22} />} title="You're all caught up" />
        </div>
      ) : (
        <ul className="card divide-y divide-brand-50 overflow-hidden">
          {data.map((n) => {
            const body = (
              <div className={cn('flex gap-3 px-5 py-4', !n.readAt && 'bg-brand-50/60')}>
                <span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', n.readAt ? 'bg-brand-100' : 'bg-brand-500')} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className={cn('text-sm', !n.readAt && 'font-semibold')}>{n.title}</p>
                  <p className="text-sm text-muted">{n.message}</p>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
                </div>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={n.link} onClick={() => void markOne(n)} className="block hover:bg-brand-50/40">
                    {body}
                  </Link>
                ) : (
                  <button className="block w-full text-left hover:bg-brand-50/40" onClick={() => void markOne(n)}>
                    {body}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
