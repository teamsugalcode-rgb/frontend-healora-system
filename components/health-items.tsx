'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { HealthItem, HealthItemType, Role } from '@/types';

const GROUPS: { type: HealthItemType; label: string; placeholder: string }[] = [
  { type: 'ALLERGY', label: 'Allergies', placeholder: 'e.g. Penicillin' },
  { type: 'CONDITION', label: 'Existing conditions', placeholder: 'e.g. Hypertension' },
  { type: 'MEDICATION', label: 'Current medications', placeholder: 'e.g. Losartan 50 mg daily' },
];

/** Allergies, conditions, and current medications; doctors verify entries (FR-2.2). */
export function HealthItems({
  patientId,
  items,
  role,
  queryKey,
}: {
  patientId: string;
  items: HealthItem[];
  role: Role;
  queryKey: unknown[];
}) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState<HealthItemType | null>(null);
  const [name, setName] = useState('');
  const [details, setDetails] = useState('');
  const canEdit = role === 'PATIENT' || role === 'DOCTOR' || role === 'NURSE';

  const refresh = () => qc.invalidateQueries({ queryKey });

  const add = async (type: HealthItemType) => {
    if (!name.trim()) return;
    try {
      await api.post(`/patients/${patientId}/health-items`, { type, name, details: details || undefined });
      setName('');
      setDetails('');
      setAdding(null);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const act = async (path: string, msg: string) => {
    try {
      await api.patch(path);
      toast.success(msg);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {GROUPS.map((g) => {
        const list = items.filter((i) => i.type === g.type);
        return (
          <div key={g.type} className={cn('rounded-2xl border p-4', g.type === 'ALLERGY' ? 'border-brand-300 bg-brand-50/60' : 'border-brand-100')}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className={cn('text-sm font-bold', g.type === 'ALLERGY' && 'text-brand-800')}>{g.label}</h3>
              {canEdit && adding !== g.type && (
                <button className="btn-ghost btn-sm" onClick={() => setAdding(g.type)} aria-label={`Add ${g.label}`}>
                  <Plus size={14} /> Add
                </button>
              )}
            </div>
            {list.length === 0 && adding !== g.type && <p className="text-sm text-muted">None recorded.</p>}
            <ul className="space-y-1.5">
              {list.map((i) => (
                <li key={i.id} className="flex items-start justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-sm ring-1 ring-brand-100">
                  <span>
                    <span className="font-medium">{i.name}</span>
                    {i.details && <span className="text-muted"> — {i.details}</span>}
                    {i.verifiedAt ? (
                      <span className="ml-1 inline-flex items-center gap-0.5 text-xs text-emerald-700" title={`Verified by ${i.verifiedBy?.firstName ?? ''} ${i.verifiedBy?.lastName ?? ''}`}>
                        <BadgeCheck size={12} /> verified
                      </span>
                    ) : (
                      <span className="ml-1 text-xs text-muted">(not yet verified)</span>
                    )}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    {role === 'DOCTOR' && !i.verifiedAt && (
                      <button className="text-xs font-semibold text-brand-700 hover:underline" onClick={() => act(`/health-items/${i.id}/verify`, 'Verified')}>
                        Verify
                      </button>
                    )}
                    {canEdit && (
                      <button className="rounded p-0.5 text-muted hover:bg-brand-50" aria-label={`Remove ${i.name}`} onClick={() => act(`/health-items/${i.id}/deactivate`, 'Removed')}>
                        <X size={14} />
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            {adding === g.type && (
              <form
                className="mt-2 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void add(g.type);
                }}
              >
                <input className="input" autoFocus placeholder={g.placeholder} value={name} onChange={(e) => setName(e.target.value)} aria-label={`${g.label} name`} />
                <input className="input" placeholder="Details (optional)" value={details} onChange={(e) => setDetails(e.target.value)} aria-label="Details" />
                <div className="flex justify-end gap-2">
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setAdding(null)}>
                    Cancel
                  </button>
                  <button className="btn-primary btn-sm">Add</button>
                </div>
              </form>
            )}
          </div>
        );
      })}
    </div>
  );
}
