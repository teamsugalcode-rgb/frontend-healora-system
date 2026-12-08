'use client';

import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, ShieldAlert } from 'lucide-react';
import { Logo } from '@/components/logo';
import { Loading, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

interface VerifyResult {
  valid: boolean;
  referenceCode?: string;
  status?: string;
  issuedAt?: string;
  patientInitials?: string;
  doctorName?: string;
  specialty?: string;
  licenseNumber?: string;
  itemCount?: number;
  clinicName?: string;
}

/** Public authenticity check reached from the QR code on a prescription (FR-6.5). */
export default function VerifyPrescriptionPage({ params }: { params: { code: string } }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['verify', params.code],
    queryFn: async () => (await api.get<VerifyResult>(`/verify/prescriptions/${encodeURIComponent(params.code)}`)).data,
  });

  return (
    <div className="flex min-h-screen flex-col items-center bg-gradient-to-br from-brand-50 via-white to-brand-100 px-5 py-12">
      <Logo />
      <main id="main" className="card-pad mt-8 w-full max-w-md">
        <h1 className="text-lg font-bold">Prescription verification</h1>
        {isLoading ? (
          <Loading />
        ) : isError || !data?.valid ? (
          <div className="mt-5 flex flex-col items-center text-center">
            <ShieldAlert size={44} className="text-red-600" />
            <p className="mt-3 font-semibold text-red-700">No matching prescription found</p>
            <p className="mt-1 text-sm text-muted">
              Reference <span className="font-mono">{decodeURIComponent(params.code)}</span> was not issued by Healora. Do not dispense
              without confirming with the clinic.
            </p>
          </div>
        ) : (
          <div className="mt-5">
            <div className="flex flex-col items-center text-center">
              <BadgeCheck size={44} className="text-emerald-600" />
              <p className="mt-3 font-semibold text-emerald-700">Authentic prescription</p>
              <p className="text-sm text-muted">Issued by {data.clinicName}</p>
            </div>
            <dl className="mt-6 divide-y divide-brand-50 text-sm">
              {[
                ['Reference', <span key="r" className="font-mono">{data.referenceCode}</span>],
                ['Status', <StatusBadge key="s" status={data.status!} />],
                ['Issued', formatDateTime(data.issuedAt)],
                ['Patient', data.patientInitials],
                ['Prescriber', `${data.doctorName} — ${data.specialty}`],
                ['License no.', data.licenseNumber],
                ['Medicines', data.itemCount],
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted">For privacy, medicine details are not shown here. Compare them with the printed copy.</p>
          </div>
        )}
      </main>
    </div>
  );
}
