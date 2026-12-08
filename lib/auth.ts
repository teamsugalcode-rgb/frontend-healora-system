'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';
import type { Profile, Role } from '@/types';

export interface SessionResponse {
  accessToken: string;
  refreshToken: string;
  user: Profile;
}

export const homeFor = (role?: Role) => (role ? '/dashboard' : '/login');

/** Redirects away from a page the current role may not open (least privilege, section 4). */
export function useRequireRole(roles: Role[]) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const allowed = !!user && roles.includes(user.role);
  useEffect(() => {
    if (user && !roles.includes(user.role)) router.replace('/dashboard');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);
  return { user, allowed };
}

export function useLogout() {
  const router = useRouter();
  const qc = useQueryClient();
  const clear = useAuthStore((s) => s.clear);
  return async (reason?: string) => {
    try {
      await api.post('/auth/logout');
    } catch {
      // session may already be gone
    }
    clear();
    qc.clear();
    router.replace(reason ? `/login?reason=${reason}` : '/login');
  };
}
