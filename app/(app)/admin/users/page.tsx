'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Lock, Pencil, Power, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDebounced } from '@/components/patient-search';
import { EmptyState, Loading, Modal, PageHeader, Pagination, Spinner, StatusBadge } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { formatDateTime, ROLE_LABELS } from '@/lib/format';
import type { Page, Role } from '@/types';

interface AdminUser {
  id: string;
  role: Role;
  email: string;
  mobile: string;
  firstName: string;
  lastName: string;
  status: string;
  twoFactorEnabled: boolean;
  failedLoginAttempts: number;
  lastLoginAt: string | null;
  createdAt: string;
  doctor: {
    specialty: string;
    licenseNumber: string;
    ptrNumber: string | null;
    s2Number: string | null;
    bio: string | null;
    consultationFee: string | number | null;
  } | null;
  patient: { id: string; patientCode: string } | null;
}

const STAFF_ROLES: Role[] = ['DOCTOR', 'RECEPTIONIST', 'NURSE', 'LAB_STAFF', 'ADMIN'];
const PASSWORD_HINT = '8–72 characters with an uppercase letter, a lowercase letter, and a number.';

export default function UsersPage() {
  useRequireRole(['ADMIN']);
  const qc = useQueryClient();
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  useEffect(() => setPage(1), [q, role, status]);
  const [editing, setEditing] = useState<AdminUser | 'new' | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['users', q, role, status, page],
    queryFn: async () =>
      (await api.get<Page<AdminUser>>('/users', { params: { search: q || undefined, role: role || undefined, status: status || undefined, page } })).data,
  });

  const act = async (u: AdminUser, action: 'deactivate' | 'activate' | 'unlock') => {
    if (action === 'deactivate' && !window.confirm(`Deactivate ${u.firstName} ${u.lastName}? They will be signed out and cannot log in.`)) return;
    try {
      await api.patch(`/users/${u.id}/${action}`);
      toast.success(action === 'unlock' ? 'Account unlocked' : action === 'activate' ? 'Account activated' : 'Account deactivated');
      void qc.invalidateQueries({ queryKey: ['users'] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Users"
        description="Manage staff and doctor accounts. Patients register themselves or are registered by the front desk."
        actions={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <UserPlus size={16} /> Add user
          </button>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_12rem_12rem]">
        <input className="input" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
        <select className="input" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">All roles</option>
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {['ACTIVE', 'PENDING_VERIFICATION', 'LOCKED', 'INACTIVE'].map((s) => (
            <option key={s} value={s}>{s.replace('_', ' ').toLowerCase()}</option>
          ))}
        </select>
      </div>
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.items.length ? (
          <EmptyState title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Email / mobile</th>
                  <th>Status</th>
                  <th>2FA</th>
                  <th>Last login</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <span className="font-semibold">{u.firstName} {u.lastName}</span>
                      {u.doctor && <span className="block text-xs text-muted">{u.doctor.specialty} · Lic. {u.doctor.licenseNumber}</span>}
                      {u.patient && <span className="block text-xs text-muted">{u.patient.patientCode}</span>}
                    </td>
                    <td>{ROLE_LABELS[u.role]}</td>
                    <td>
                      {u.email}
                      <span className="block text-xs text-muted">{u.mobile}</span>
                    </td>
                    <td><StatusBadge status={u.status} /></td>
                    <td>{u.twoFactorEnabled ? 'On' : '—'}</td>
                    <td className="whitespace-nowrap">{formatDateTime(u.lastLoginAt)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        {u.role !== 'PATIENT' && (
                          <button className="btn-ghost btn-sm" onClick={() => setEditing(u)} aria-label="Edit" title="Edit">
                            <Pencil size={14} />
                          </button>
                        )}
                        <button className="btn-ghost btn-sm" onClick={() => setResetting(u)} aria-label="Reset password" title="Reset password">
                          <KeyRound size={14} />
                        </button>
                        {u.status === 'LOCKED' && (
                          <button className="btn-ghost btn-sm" onClick={() => act(u, 'unlock')} aria-label="Unlock" title="Unlock">
                            <Lock size={14} />
                          </button>
                        )}
                        {u.status === 'INACTIVE' ? (
                          <button className="btn-ghost btn-sm text-emerald-700" onClick={() => act(u, 'activate')} aria-label="Activate" title="Activate">
                            <Power size={14} />
                          </button>
                        ) : (
                          <button className="btn-ghost btn-sm text-red-700" onClick={() => act(u, 'deactivate')} aria-label="Deactivate" title="Deactivate">
                            <Power size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />}
      </div>
      {editing && <UserModal user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {resetting && <ResetPasswordModal user={resetting} onClose={() => setResetting(null)} />}
    </>
  );
}

function UserModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    role: user?.role ?? 'RECEPTIONIST',
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    mobile: user?.mobile ?? '',
    password: '',
    specialty: user?.doctor?.specialty ?? '',
    licenseNumber: user?.doctor?.licenseNumber ?? '',
    ptrNumber: user?.doctor?.ptrNumber ?? '',
    s2Number: user?.doctor?.s2Number ?? '',
    consultationFee: user?.doctor?.consultationFee?.toString() ?? '',
    bio: user?.doctor?.bio ?? '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const isDoctor = form.role === 'DOCTOR';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const doctor = isDoctor
      ? {
          specialty: form.specialty,
          licenseNumber: form.licenseNumber,
          ptrNumber: form.ptrNumber || undefined,
          s2Number: form.s2Number || undefined,
          bio: form.bio || undefined,
          consultationFee: form.consultationFee ? Number(form.consultationFee) : undefined,
        }
      : undefined;
    try {
      if (user) {
        await api.patch(`/users/${user.id}`, { firstName: form.firstName, lastName: form.lastName, email: form.email, mobile: form.mobile, doctor: user.doctor ? doctor : undefined });
        toast.success('User updated');
      } else {
        await api.post('/users', { role: form.role, firstName: form.firstName, lastName: form.lastName, email: form.email, mobile: form.mobile, password: form.password, doctor });
        toast.success('User created');
      }
      void qc.invalidateQueries({ queryKey: ['users'] });
      void qc.invalidateQueries({ queryKey: ['doctors'] });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={user ? `Edit ${user.firstName} ${user.lastName}` : 'Add user'} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="u-role">Role</label>
          <select id="u-role" className="input" value={form.role} onChange={set('role')} disabled={!!user}>
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
            ))}
          </select>
        </div>
        <div />
        <div>
          <label className="label" htmlFor="u-first">First name</label>
          <input id="u-first" className="input" required value={form.firstName} onChange={set('firstName')} />
        </div>
        <div>
          <label className="label" htmlFor="u-last">Last name</label>
          <input id="u-last" className="input" required value={form.lastName} onChange={set('lastName')} />
        </div>
        <div>
          <label className="label" htmlFor="u-email">Email</label>
          <input id="u-email" type="email" className="input" required value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label" htmlFor="u-mobile">Mobile</label>
          <input id="u-mobile" className="input" required placeholder="09171234567" value={form.mobile} onChange={set('mobile')} />
        </div>
        {!user && (
          <div className="sm:col-span-2">
            <label className="label" htmlFor="u-pass">Temporary password</label>
            <input id="u-pass" type="password" className="input" required autoComplete="new-password" value={form.password} onChange={set('password')} />
            <p className="hint">{PASSWORD_HINT} Share it with the user securely and ask them to change it.</p>
          </div>
        )}
        {isDoctor && (!user || user.doctor) && (
          <>
            <h3 className="mt-2 font-bold text-brand-900 sm:col-span-2">Doctor profile</h3>
            <div>
              <label className="label" htmlFor="u-spec">Specialty</label>
              <input id="u-spec" className="input" required value={form.specialty} onChange={set('specialty')} />
            </div>
            <div>
              <label className="label" htmlFor="u-lic">PRC license no.</label>
              <input id="u-lic" className="input" required value={form.licenseNumber} onChange={set('licenseNumber')} />
            </div>
            <div>
              <label className="label" htmlFor="u-ptr">PTR no.</label>
              <input id="u-ptr" className="input" value={form.ptrNumber} onChange={set('ptrNumber')} />
            </div>
            <div>
              <label className="label" htmlFor="u-s2">S2 license no.</label>
              <input id="u-s2" className="input" value={form.s2Number} onChange={set('s2Number')} />
              <p className="hint">Required to prescribe controlled drugs.</p>
            </div>
            <div>
              <label className="label" htmlFor="u-fee">Consultation fee (₱)</label>
              <input id="u-fee" type="number" min={0} step="0.01" className="input" value={form.consultationFee} onChange={set('consultationFee')} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="u-bio">Bio</label>
              <textarea id="u-bio" className="input min-h-[70px]" value={form.bio} onChange={set('bio')} />
            </div>
          </>
        )}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>
            {busy && <Spinner className="text-white" />} {user ? 'Save' : 'Create user'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/users/${user.id}/reset-password`, { password });
      toast.success('Password reset. The account is unlocked and signed out everywhere.');
      void qc.invalidateQueries({ queryKey: ['users'] });
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onClose={onClose} title={`Reset password for ${user.firstName} ${user.lastName}`}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="rp-pass">New temporary password</label>
          <input id="rp-pass" type="password" className="input" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="hint">{PASSWORD_HINT}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy && <Spinner className="text-white" />} Reset password</button>
        </div>
      </form>
    </Modal>
  );
}
