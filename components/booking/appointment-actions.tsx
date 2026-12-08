'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { SlotPicker } from '@/components/booking/slot-picker';
import { Modal, Notice, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import { doctorName, formatDateTime } from '@/lib/format';
import type { Appointment, Slot } from '@/types';

export function RescheduleModal({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [slot, setSlot] = useState<Slot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!appointment) return null;

  const save = async () => {
    if (!slot) return;
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/appointments/${appointment.id}/reschedule`, { startAt: slot.startAt });
      toast.success('Appointment rescheduled');
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      setSlot(null);
      onClose();
    } catch (err) {
      if (errorData(err)?.code === 'SLOT_TAKEN') {
        setSlot(null);
        void qc.invalidateQueries({ queryKey: ['availability', appointment.doctor.id] });
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Reschedule with ${doctorName(appointment.doctor)}`} wide>
      <p className="mb-4 text-sm text-muted">Currently {formatDateTime(appointment.startAt)}. Choose a new time.</p>
      {error && (
        <div className="mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <SlotPicker doctorId={appointment.doctor.id} value={slot} onChange={setSlot} />
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-outline" onClick={onClose}>
          Keep current time
        </button>
        <button className="btn-primary" disabled={!slot || busy} onClick={save}>
          {busy && <Spinner className="text-white" />} Move appointment
        </button>
      </div>
    </Modal>
  );
}

export function CancelModal({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!appointment) return null;

  const cancel = async () => {
    setBusy(true);
    try {
      await api.patch(`/appointments/${appointment.id}/cancel`, { reason: reason || undefined });
      toast.success('Appointment cancelled');
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      setReason('');
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Cancel appointment">
      <p className="text-sm text-muted">
        {formatDateTime(appointment.startAt)} with {doctorName(appointment.doctor)} (ref {appointment.referenceNo}). The time slot will be
        released to other patients.
      </p>
      <label className="label mt-4" htmlFor="cancel-reason">
        Reason <span className="font-normal text-muted">(optional)</span>
      </label>
      <textarea id="cancel-reason" className="input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-outline" onClick={onClose}>
          Keep appointment
        </button>
        <button className="btn-danger" disabled={busy} onClick={cancel}>
          {busy && <Spinner />} Cancel appointment
        </button>
      </div>
    </Modal>
  );
}
