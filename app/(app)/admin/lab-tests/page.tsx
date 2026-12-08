'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, TestTubes, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { refRange } from '@/components/lab-values';
import { EmptyState, Loading, Modal, PageHeader, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import type { LabTest } from '@/types';

export default function LabTestsPage() {
  useRequireRole(['ADMIN']);
  const { data, isLoading } = useQuery({
    queryKey: ['lab-tests', 'all'],
    queryFn: async () => (await api.get<LabTest[]>('/lab-tests', { params: { includeInactive: 'true' } })).data,
  });
  const [editing, setEditing] = useState<LabTest | 'new' | null>(null);

  return (
    <>
      <PageHeader
        title="Lab test catalog"
        description="Tests doctors can order, with the parameters and reference ranges lab staff fill in."
        actions={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Plus size={16} /> Add test
          </button>
        }
      />
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.length ? (
          <EmptyState icon={<TestTubes size={22} />} title="No lab tests yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Specimen</th>
                  <th>Parameters</th>
                  <th>Flags</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((t) => (
                  <tr key={t.id} className={t.isActive ? '' : 'opacity-60'}>
                    <td className="font-mono text-xs">{t.code}</td>
                    <td className="font-semibold">{t.name}</td>
                    <td>{t.category ?? '—'}</td>
                    <td>{t.specimenType ?? '—'}</td>
                    <td>{t.parameters.length}</td>
                    <td className="space-x-1">
                      {t.isSensitive && <span className="badge bg-amber-50 text-amber-800 ring-1 ring-amber-200">Sensitive</span>}
                      {t.autoRelease && <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">Auto-release</span>}
                      {!t.isActive && <span className="badge bg-gray-100 text-gray-700">Inactive</span>}
                    </td>
                    <td className="text-right">
                      <button className="btn-ghost btn-sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}>
                        <Pencil size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing && <LabTestModal test={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

interface ParamRow {
  name: string;
  unit: string;
  refLow: string;
  refHigh: string;
  refText: string;
}

function LabTestModal({ test, onClose }: { test: LabTest | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    code: test?.code ?? '',
    name: test?.name ?? '',
    category: test?.category ?? '',
    specimenType: test?.specimenType ?? '',
    isSensitive: test?.isSensitive ?? false,
    autoRelease: test?.autoRelease ?? false,
    isActive: test?.isActive ?? true,
  });
  const [params, setParams] = useState<ParamRow[]>(
    test?.parameters.map((p) => ({
      name: p.name,
      unit: p.unit ?? '',
      refLow: p.refLow?.toString() ?? '',
      refHigh: p.refHigh?.toString() ?? '',
      refText: p.refText ?? '',
    })) ?? [],
  );
  const [busy, setBusy] = useState(false);
  const setP = (i: number, k: keyof ParamRow, v: string) => setParams((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body = {
      ...form,
      category: form.category || undefined,
      specimenType: form.specimenType || undefined,
      parameters: params
        .filter((p) => p.name.trim())
        .map((p, i) => ({
          name: p.name,
          unit: p.unit || undefined,
          refLow: p.refLow === '' ? null : Number(p.refLow),
          refHigh: p.refHigh === '' ? null : Number(p.refHigh),
          refText: p.refText || undefined,
          sortOrder: i,
        })),
    };
    try {
      if (test) await api.put(`/lab-tests/${test.id}`, body);
      else await api.post('/lab-tests', body);
      toast.success(test ? 'Test updated' : 'Test added');
      void qc.invalidateQueries({ queryKey: ['lab-tests'] });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={test ? `Edit ${test.name}` : 'Add lab test'} wide>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="t-code">Code</label>
            <input id="t-code" className="input uppercase" required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} />
          </div>
          <div className="sm:col-span-3">
            <label className="label" htmlFor="t-name">Name</label>
            <input id="t-name" className="input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="t-cat">Category</label>
            <input id="t-cat" className="input" placeholder="Hematology" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="t-spec">Specimen</label>
            <input id="t-spec" className="input" placeholder="Blood" value={form.specimenType} onChange={(e) => setForm((f) => ({ ...f, specimenType: e.target.value }))} />
          </div>
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          {(
            [
              ['isSensitive', 'Sensitive (HIV, pregnancy…): doctor decides if it can be viewed online'],
              ['autoRelease', 'Release to patient automatically when resulted'],
              ['isActive', 'Active'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={form[k]} onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.checked }))} />
              {label}
            </label>
          ))}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-bold text-brand-900">Parameters</h3>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setParams((ps) => [...ps, { name: '', unit: '', refLow: '', refHigh: '', refText: '' }])}>
              <Plus size={14} /> Add parameter
            </button>
          </div>
          {params.length === 0 ? (
            <p className="text-sm text-muted">No parameters. Lab staff will upload a report file instead.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Unit</th>
                    <th>Low</th>
                    <th>High</th>
                    <th>Ref. text</th>
                    <th>Shown as</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {params.map((p, i) => (
                    <tr key={i}>
                      <td><input className="input min-w-[9rem] py-1.5" value={p.name} onChange={(e) => setP(i, 'name', e.target.value)} aria-label="Parameter name" /></td>
                      <td><input className="input w-24 py-1.5" value={p.unit} onChange={(e) => setP(i, 'unit', e.target.value)} aria-label="Unit" /></td>
                      <td><input className="input w-20 py-1.5" inputMode="decimal" value={p.refLow} onChange={(e) => setP(i, 'refLow', e.target.value)} aria-label="Low" /></td>
                      <td><input className="input w-20 py-1.5" inputMode="decimal" value={p.refHigh} onChange={(e) => setP(i, 'refHigh', e.target.value)} aria-label="High" /></td>
                      <td><input className="input w-28 py-1.5" value={p.refText} onChange={(e) => setP(i, 'refText', e.target.value)} aria-label="Reference text" /></td>
                      <td className="whitespace-nowrap text-xs text-muted">
                        {refRange({ refLow: p.refLow === '' ? null : Number(p.refLow), refHigh: p.refHigh === '' ? null : Number(p.refHigh), refText: p.refText || null })}
                      </td>
                      <td>
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setParams((ps) => ps.filter((_, j) => j !== i))} aria-label="Remove parameter">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy && <Spinner className="text-white" />} Save</button>
        </div>
      </form>
    </Modal>
  );
}
