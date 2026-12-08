'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { SlotPicker } from '@/components/booking/slot-picker';
import { PatientSearch } from '@/components/patient-search';
import { Modal, Notice, Spinner } from '@/components/ui';
import { api, errorData, errorMessage } from '@/lib/api';
import { doctorName } from '@/lib/format';
import { useDoctors } from '@/lib/queries';
import type { AppointmentType, PatientSummary, Slot } from '@/types';

/** Walk-in and phone bookings on behalf of a patient (FR-4.4). */
export function StaffBookingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: doctors } = useDoctors();
  const [patient, setPatient] = useState<PatientSummary | null>(null);
  const [doctorId, setDoctorId] = useState('');
  const [slot, setSlot] = useState<Slot | null>(null);
  const [reason, setReason] = useState('');
  const [type, setType] = useState<AppointmentType>('NEW');
  const [source, setSource] = useState<'WALK_IN' | 'PHONE'>('WALK_IN');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setPatient(null);
    setDoctorId('');
    setSlot(null);
    setReason('');
    setType('NEW');
    setError(null);
  };

  const save = async () => {
    if (!patient || !doctorId || !slot) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/appointments', { patientId: patient.id, doctorId, startAt: slot.startAt, reason, type, source });
      toast.success(`Booked ${data.referenceNo}`);
      void qc.invalidateQueries({ queryKey: ['appointments'] });
      void qc.invalidateQueries({ queryKey: ['queue'] });
      reset();
      onClose();
    } catch (err) {
      if (errorData(err)?.code === 'SLOT_TAKEN') {
        setSlot(null);
        void qc.invalidateQueries({ queryKey: ['availability', doctorId] });
      }
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Book for a patient" wide>
      <div className="space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        <div>
          <span className="label">Patient</span>
          <PatientSearch value={patient} onSelect={setPatient} />
          <p className="hint">Not registered yet? Register them first on the Patients page.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="sb-doctor">Doctor</label>
            <select
              id="sb-doctor"
              className="input"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                setSlot(null);
              }}
            >
              <option value="">Choose a doctor…</option>
              {doctors?.map((d) => (
                <option key={d.id} value={d.id}>
                  {doctorName(d)} — {d.specialty}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sb-source">Booked via</label>
            <select id="sb-source" className="input" value={source} onChange={(e) => setSource(e.target.value as 'WALK_IN' | 'PHONE')}>
              <option value="WALK_IN">Walk-in</option>
              <option value="PHONE">Phone</option>
            </select>
          </div>
        </div>
        {doctorId && <SlotPicker doctorId={doctorId} value={slot} onChange={setSlot} />}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="sb-reason">Reason for visit</label>
            <input id="sb-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          </div>
          <div>
            <label className="label" htmlFor="sb-type">Visit type</label>
            <select id="sb-type" className="input" value={type} onChange={(e) => setType(e.target.value as AppointmentType)}>
              <option value="NEW">New</option>
              <option value="FOLLOW_UP">Follow-up</option>
              <option value="LAB_REVIEW">Lab / result review</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy || !patient || !slot || reason.trim().length < 2} onClick={save}>
            {busy && <Spinner className="text-white" />} Book appointment
          </button>
        </div>
      </div>
    </Modal>
  );
}
