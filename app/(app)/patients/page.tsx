'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Search, UserPlus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useDebounced } from '@/components/patient-search';
import { EmptyState, Loading, Modal, PageHeader, Pagination, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { age, formatDateOnly, fullName } from '@/lib/format';
import type { Page, PatientSummary } from '@/types';

function PatientsList() {
  const { user } = useRequireRole(['RECEPTIONIST', 'NURSE', 'DOCTOR', 'LAB_STAFF']);
  const params = useSearchParams();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [registering, setRegistering] = useState(params.get('new') === '1');
  const q = useDebounced(search);
  useEffect(() => setPage(1), [q]);

  const { data, isLoading } = useQuery({
    queryKey: ['patients', 'list', q, page],
    queryFn: async () => (await api.get<Page<PatientSummary>>('/patients', { params: { search: q || undefined, page, pageSize: 20 } })).data,
  });

  return (
    <>
      <PageHeader
        title="Patients"
        description="Search by name, patient ID, mobile, or email."
        actions={
          user?.role === 'RECEPTIONIST' && (
            <button className="btn-primary" onClick={() => setRegistering(true)}>
              <UserPlus size={16} /> Register patient
            </button>
          )
        }
      />
      <div className="relative mb-4 max-w-lg">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="input pl-9" placeholder="Search patients" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search patients" />
      </div>
      <div className="card overflow-hidden">
        {isLoading ? (
          <Loading />
        ) : !data?.items.length ? (
          <EmptyState icon={<Users size={22} />} title="No patients found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient ID</th>
                  <th>Name</th>
                  <th>Birthdate</th>
                  <th>Sex</th>
                  <th>Mobile</th>
                  <th>Portal</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs">{p.patientCode}</td>
                    <td>
                      <Link href={`/patients/${p.id}`} className="font-semibold text-brand-800 hover:underline">
                        {fullName(p)}
                      </Link>
                    </td>
                    <td>
                      {formatDateOnly(p.birthDate)} <span className="text-xs text-muted">({age(p.birthDate)})</span>
                    </td>
                    <td>{p.sex === 'FEMALE' ? 'F' : 'M'}</td>
                    <td>{p.mobile}</td>
                    <td>{p.userId ? <span className="badge bg-brand-50 text-brand-800 ring-1 ring-brand-200">Linked</span> : <span className="text-xs text-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />}
      </div>
      <RegisterPatientModal open={registering} onClose={() => setRegistering(false)} />
    </>
  );
}

export default function PatientsPage() {
  return (
    <Suspense>
      <PatientsList />
    </Suspense>
  );
}

/** Front desk registers walk-in patients without a portal account. */
function RegisterPatientModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    birthDate: '',
    sex: '',
    mobile: '',
    email: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
    consent: false,
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
      const { data } = await api.post<PatientSummary>('/patients', body);
      toast.success(`Registered ${data.patientCode}`);
      onClose();
      router.push(`/patients/${data.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Register patient" wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="r-first">First name</label>
          <input id="r-first" className="input" required value={form.firstName} onChange={set('firstName')} />
        </div>
        <div>
          <label className="label" htmlFor="r-middle">Middle name</label>
          <input id="r-middle" className="input" value={form.middleName} onChange={set('middleName')} />
        </div>
        <div>
          <label className="label" htmlFor="r-last">Last name</label>
          <input id="r-last" className="input" required value={form.lastName} onChange={set('lastName')} />
        </div>
        <div>
          <label className="label" htmlFor="r-birth">Birthdate</label>
          <input id="r-birth" type="date" className="input" required value={form.birthDate} onChange={set('birthDate')} />
        </div>
        <div>
          <label className="label" htmlFor="r-sex">Sex</label>
          <select id="r-sex" className="input" required value={form.sex} onChange={set('sex')}>
            <option value="">Select…</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="r-mobile">Mobile</label>
          <input id="r-mobile" className="input" required placeholder="09171234567" value={form.mobile} onChange={set('mobile')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="r-address">Address</label>
          <input id="r-address" className="input" value={form.address} onChange={set('address')} />
        </div>
        <div>
          <label className="label" htmlFor="r-email">Email</label>
          <input id="r-email" type="email" className="input" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label" htmlFor="r-ecn">Emergency contact</label>
          <input id="r-ecn" className="input" value={form.emergencyContactName} onChange={set('emergencyContactName')} />
        </div>
        <div>
          <label className="label" htmlFor="r-ecp">Their phone</label>
          <input id="r-ecp" className="input" value={form.emergencyContactPhone} onChange={set('emergencyContactPhone')} />
        </div>
        <div>
          <label className="label" htmlFor="r-ecr">Relationship</label>
          <input id="r-ecr" className="input" value={form.emergencyContactRelation} onChange={set('emergencyContactRelation')} />
        </div>
        <label className="flex items-start gap-2.5 text-sm sm:col-span-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-700" checked={form.consent} onChange={set('consent')} required />
          The patient signed the data privacy consent form (RA 10173).
        </label>
        <div className="flex justify-end gap-2 sm:col-span-3">
          <button type="button" className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy || !form.consent}>
            {busy && <Spinner className="text-white" />} Register
          </button>
        </div>
      </form>
    </Modal>
  );
}
