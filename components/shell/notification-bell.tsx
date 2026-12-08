'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { api, background } from '@/lib/api';

export function NotificationBell() {
  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => (await api.get<{ count: number }>('/notifications/unread-count', background)).data,
    refetchInterval: 60_000,
  });
  const count = data?.count ?? 0;
  return (
    <Link
      href="/notifications"
      className="relative rounded-full border border-brand-100 bg-white p-2 text-brand-800 transition-colors hover:bg-brand-50"
      aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
    >
      <Bell size={18} />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
