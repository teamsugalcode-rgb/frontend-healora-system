'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateOnly, fullName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Page, PatientSummary } from '@/types';

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/** Find a patient by name, patient ID, or mobile. */
export function PatientSearch({ value, onSelect }: { value: PatientSummary | null; onSelect: (p: PatientSummary | null) => void }) {
  const [term, setTerm] = useState('');
  const q = useDebounced(term);
  const { data, isFetching } = useQuery({
    queryKey: ['patients', 'search', q],
    queryFn: async () => (await api.get<Page<PatientSummary>>('/patients', { params: { search: q, pageSize: 8 } })).data,
    enabled: q.length >= 2,
  });

  if (value) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm">
        <span>
          <strong>{fullName(value)}</strong> · {value.patientCode} · {formatDateOnly(value.birthDate)}
        </span>
        <button type="button" className="link text-xs" onClick={() => onSelect(null)}>
          Change
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          className="input pl-9"
          placeholder="Name, patient ID, or mobile"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Search patients"
        />
      </div>
      {q.length >= 2 && (
        <ul className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-brand-100">
          {isFetching && <li className="px-3 py-2 text-sm text-muted">Searching…</li>}
          {data?.items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className={cn('flex w-full justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-brand-50')}
                onClick={() => onSelect(p)}
              >
                <span className="font-medium">{fullName(p)}</span>
                <span className="text-xs text-muted">
                  {p.patientCode} · {formatDateOnly(p.birthDate)} · {p.mobile}
                </span>
              </button>
            </li>
          ))}
          {data && !data.items.length && <li className="px-3 py-2 text-sm text-muted">No patients match.</li>}
        </ul>
      )}
    </div>
  );
}
