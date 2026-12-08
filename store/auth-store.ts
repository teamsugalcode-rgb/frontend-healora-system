'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Profile } from '@/types';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: Profile | null;
  hydrated: boolean;
  setSession: (accessToken: string, refreshToken: string, user: Profile) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  setUser: (user: Profile) => void;
  clear: () => void;
  setHydrated: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      hydrated: false,
      setSession: (accessToken, refreshToken, user) => set({ accessToken, refreshToken, user }),
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (user) => set({ user }),
      clear: () => set({ accessToken: null, refreshToken: null, user: null }),
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: 'healora-auth',
      partialize: (s) => ({ accessToken: s.accessToken, refreshToken: s.refreshToken, user: s.user }),
      // Rehydration from localStorage runs synchronously while the store is being created, before
      // `useAuthStore` is assigned, so mark it hydrated through the initial state's own setter.
      onRehydrateStorage: (initial) => () => {
        initial.setHydrated();
      },
    },
  ),
);

export type Lang = 'en' | 'fil';

interface PrefState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

export const usePrefStore = create<PrefState>()(
  persist((set) => ({ lang: 'en', setLang: (lang) => set({ lang }) }), { name: 'healora-prefs' }),
);
