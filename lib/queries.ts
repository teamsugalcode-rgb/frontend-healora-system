'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { ClinicProfile, DoctorSummary } from '@/types';

export function useDoctors() {
  return useQuery({
    queryKey: ['doctors'],
    queryFn: async () => (await api.get<DoctorSummary[]>('/doctors')).data,
    staleTime: 5 * 60_000,
  });
}

export function useClinic() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => (await api.get<{ clinic: ClinicProfile; booking: { cancellationCutoffHours: number } }>('/settings/public')).data,
    staleTime: 5 * 60_000,
  });
}
