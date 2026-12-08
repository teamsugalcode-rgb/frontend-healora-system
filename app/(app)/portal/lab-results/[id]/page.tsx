'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Download, FileText, MessageSquareHeart } from 'lucide-react';
import toast from 'react-hot-toast';
import { LabValuesTable } from '@/components/lab-values';
import { TrendChart, type TrendSeries } from '@/components/trend-chart';
import { Loading, Notice, PageHeader, SectionTitle, Spinner } from '@/components/ui';
import { api, downloadFile, errorMessage } from '@/lib/api';
import { useRequireRole } from '@/lib/auth';
import { doctorName, formatDateTime } from '@/lib/format';
import { labResultPdf } from '@/lib/pdf';
import type { ClinicProfile, LabOrder } from '@/types';

export default function LabResultDetailPage({ params }: { params: { id: string } }) {
  useRequireRole(['PATIENT']);
  const [busy, setBusy] = useState(false);
  const { data: order, isLoading, error } = useQuery({
    queryKey: ['lab-order', params.id],
    queryFn: async () => (await api.get<LabOrder>(`/lab-orders/${params.id}`)).data,
  });
  const { data: trends } = useQuery({
    queryKey: ['lab-trends', order?.labTest.id],
    enabled: !!order && !order.inClinicOnly,
    queryFn: async () =>
      (await api.get<{ parameters: TrendSeries[] }>('/lab-orders/trends', { params: { labTestId: order!.labTest.id } })).data,
  });

  const pdf = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const { data } = await api.get<{ clinic: ClinicProfile }>('/settings/public');
      await labResultPdf(order, data.clinic);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const multiPoint = trends?.parameters.filter((p) => p.points.length > 1) ?? [];

  return (
    <>
      <Link href="/portal/lab-results" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">
        <ArrowLeft size={16} /> All results
      </Link>
      {isLoading ? (
        <Loading />
      ) : error || !order ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : (
        <>
          <PageHeader
            title={order.labTest.name}
            description={`Order ${order.orderNo} · Released ${formatDateTime(order.releasedAt)} · Requested by ${doctorName(order.doctor)}`}
            actions={
              !order.inClinicOnly && (
                <>
                  {order.hasFile && (
                    <button
                      className="btn-outline"
                      onClick={() => downloadFile(`/lab-orders/${order.id}/file`, order.fileName ?? 'report').catch((e) => toast.error(errorMessage(e)))}
                    >
                      <FileText size={16} /> Lab report file
                    </button>
                  )}
                  <button className="btn-primary" onClick={pdf} disabled={busy}>
                    {busy ? <Spinner className="text-white" /> : <Download size={16} />} Download PDF
                  </button>
                </>
              )
            }
          />
          {order.inClinicOnly ? (
            <div className="card-pad flex items-start gap-4">
              <span className="rounded-full bg-brand-100 p-3 text-brand-700">
                <Building2 size={22} />
              </span>
              <div>
                <h2 className="font-bold">Please visit the clinic for this result</h2>
                <p className="mt-1 text-sm text-muted">
                  For your privacy, this type of result is released in person. Please visit or call the clinic to arrange it.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {order.interpretation && (
                <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
                  <MessageSquareHeart size={20} className="mt-0.5 shrink-0 text-brand-700" />
                  <div>
                    <p className="text-sm font-semibold text-brand-900">Note from {doctorName(order.doctor)}</p>
                    <p className="mt-0.5 text-sm">{order.interpretation}</p>
                  </div>
                </div>
              )}
              <div className="card overflow-hidden">
                <LabValuesTable values={order.values} />
                {order.remarks && <p className="px-4 py-3 text-sm text-muted">Remarks: {order.remarks}</p>}
              </div>
              {multiPoint.length > 0 && (
                <div className="card-pad">
                  <SectionTitle>Your trend over time</SectionTitle>
                  <div className="grid gap-6 lg:grid-cols-2">
                    {multiPoint.map((s) => (
                      <TrendChart key={s.name} series={s} />
                    ))}
                  </div>
                </div>
              )}
              <p className="text-xs text-muted">
                Results outside the reference range are not always a cause for concern. Talk with your doctor about what they mean for you.
              </p>
            </div>
          )}
        </>
      )}
    </>
  );
}
