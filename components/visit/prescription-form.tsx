'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal, Notice, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import type { PrescriptionItem } from '@/types';

const EMPTY: PrescriptionItem = { genericName: '', brandName: '', dosage: '', frequency: '', duration: '', quantity: '', instructions: '' };

/** Doctors prescribe with generic and brand name, dosage, frequency, duration, quantity, instructions (FR-6.1). */
export function PrescriptionForm({ visitId, open, onClose, queryKey }: { visitId: string; open: boolean; onClose: () => void; queryKey: unknown[] }) {
  const qc = useQueryClient();
  const [items, setItems] = useState<PrescriptionItem[]>([{ ...EMPTY }]);
  const [notes, setNotes] = useState('');
  const [isControlled, setControlled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState<{ drug: string; allergy: string }[] | null>(null);

  const setItem = (i: number, k: keyof PrescriptionItem, v: string) => setItems((list) => list.map((it, j) => (j === i ? { ...it, [k]: v } : it)));

  const submit = async (acknowledge = false) => {
    setBusy(true);
    try {
      await api.post('/prescriptions', {
        visitId,
        notes: notes || undefined,
        isControlled,
        acknowledgeAllergyWarning: acknowledge || undefined,
        items: items.map((it) => ({ ...it, brandName: it.brandName || undefined, instructions: it.instructions || undefined })),
      });
      toast.success('Prescription issued');
      setItems([{ ...EMPTY }]);
      setNotes('');
      setControlled(false);
      setConflicts(null);
      await qc.invalidateQueries({ queryKey });
      onClose();
    } catch (err) {
      const d = errorData<{ conflicts?: { drug: string; allergy: string }[] }>(err);
      if (d?.code === 'ALLERGY_WARNING' && d.conflicts) setConflicts(d.conflicts);
      else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const valid = items.every((it) => it.genericName.trim().length >= 2 && it.dosage && it.frequency && it.duration && it.quantity);

  return (
    <>
      <Modal open={open} onClose={onClose} title="New prescription" wide>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="space-y-4"
        >
          {items.map((it, i) => (
            <fieldset key={i} className="rounded-2xl border border-brand-100 p-4">
              <legend className="px-1 text-sm font-bold text-brand-800">Medicine {i + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-6">
                <div className="sm:col-span-3">
                  <label className="label text-xs" htmlFor={`g${i}`}>Generic name</label>
                  <input id={`g${i}`} className="input" required value={it.genericName} onChange={(e) => setItem(i, 'genericName', e.target.value)} />
                </div>
                <div className="sm:col-span-3">
                  <label className="label text-xs" htmlFor={`b${i}`}>Brand <span className="font-normal text-muted">(optional)</span></label>
                  <input id={`b${i}`} className="input" value={it.brandName ?? ''} onChange={(e) => setItem(i, 'brandName', e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs" htmlFor={`d${i}`}>Dosage</label>
                  <input id={`d${i}`} className="input" required placeholder="500 mg tablet" value={it.dosage} onChange={(e) => setItem(i, 'dosage', e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label text-xs" htmlFor={`f${i}`}>Frequency</label>
                  <input id={`f${i}`} className="input" required placeholder="3 times a day" value={it.frequency} onChange={(e) => setItem(i, 'frequency', e.target.value)} />
                </div>
                <div>
                  <label className="label text-xs" htmlFor={`du${i}`}>Duration</label>
                  <input id={`du${i}`} className="input" required placeholder="7 days" value={it.duration} onChange={(e) => setItem(i, 'duration', e.target.value)} />
                </div>
                <div>
                  <label className="label text-xs" htmlFor={`q${i}`}>Quantity</label>
                  <input id={`q${i}`} className="input" required placeholder="21" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} />
                </div>
                <div className="sm:col-span-6">
                  <label className="label text-xs" htmlFor={`in${i}`}>Instructions <span className="font-normal text-muted">(optional)</span></label>
                  <input id={`in${i}`} className="input" placeholder="Take after meals" value={it.instructions ?? ''} onChange={(e) => setItem(i, 'instructions', e.target.value)} />
                </div>
              </div>
              {items.length > 1 && (
                <button type="button" className="btn-ghost btn-sm mt-2 text-red-700" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>
                  <Trash2 size={14} /> Remove
                </button>
              )}
            </fieldset>
          ))}
          <button type="button" className="btn-outline btn-sm" onClick={() => setItems((l) => [...l, { ...EMPTY }])}>
            <Plus size={14} /> Add another medicine
          </button>
          <div>
            <label className="label" htmlFor="rx-notes">Notes <span className="font-normal text-muted">(optional)</span></label>
            <textarea id="rx-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-brand-700" checked={isControlled} onChange={(e) => setControlled(e.target.checked)} />
            Special-controlled drug (follows regulatory format; may be restricted from online download)
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-primary" disabled={busy || !valid}>
              {busy && <Spinner className="text-white" />} Issue prescription
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={!!conflicts} onClose={() => setConflicts(null)} title="Allergy warning">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 shrink-0 text-brand-700" />
          <div className="space-y-2 text-sm">
            <p>This prescription may conflict with the patient&apos;s documented allergies:</p>
            <ul className="list-disc space-y-1 pl-5">
              {conflicts?.map((c, i) => (
                <li key={i}>
                  <strong>{c.drug}</strong> — allergy to <strong>{c.allergy}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-4">
          <Notice tone="warn">Only continue if you have confirmed this is clinically appropriate. Your decision is recorded.</Notice>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => setConflicts(null)}>
            Go back and change
          </button>
          <button className="btn-danger" disabled={busy} onClick={() => submit(true)}>
            Prescribe anyway
          </button>
        </div>
      </Modal>
    </>
  );
}
