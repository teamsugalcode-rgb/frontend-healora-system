'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/shell/app-shell';
import { Loading } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';
import type { Profile } from '@/types';

/** Every page in this group requires a signed-in user. */
export default function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, accessToken, user, setUser, clear } = useAuthStore();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken) {
      router.replace('/login');
      return;
    }
    let cancelled = false;
    api
      .get<Profile>('/auth/me')
      .then(({ data }) => {
        if (cancelled) return;
        setUser(data);
        setChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        clear();
        router.replace('/login?reason=expired');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, accessToken]);

  if (!hydrated || !checked || !user) return <Loading label="Opening Healora…" />;
  return <AppShell>{children}</AppShell>;
}
