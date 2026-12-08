'use client';

import { cn } from '@/lib/utils';
import type { LabValue } from '@/types';

export function refRange(v: Pick<LabValue, 'refLow' | 'refHigh' | 'refText'>) {
  if (v.refText) return v.refText;
  if (v.refLow !== null && v.refHigh !== null) return `${v.refLow} – ${v.refHigh}`;
  if (v.refLow !== null) return `≥ ${v.refLow}`;
  if (v.refHigh !== null) return `≤ ${v.refHigh}`;
  return '—';
}

const FLAG_LABEL: Record<string, string> = { H: 'High', L: 'Low', A: 'Abnormal' };

/** Structured result values with abnormal flags (FR-7.4, FR-7.6). */
export function LabValuesTable({ values }: { values: LabValue[] }) {
  if (!values.length) return <p className="text-sm text-muted">No structured values. See the attached report.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="table">
        <thead>
          <tr>
            <th>Test</th>
            <th>Result</th>
            <th>Unit</th>
            <th>Reference range</th>
          </tr>
        </thead>
        <tbody>
          {values.map((v) => (
            <tr key={v.id} className={cn(v.isAbnormal && 'bg-brand-50/60')}>
              <td className="font-medium">{v.parameterName}</td>
              <td className={cn('font-semibold', v.isAbnormal && 'text-brand-700')}>
                {v.value}
                {v.flag && <span className="badge ml-2 bg-brand-700 text-white">{FLAG_LABEL[v.flag] ?? v.flag}</span>}
              </td>
              <td className="text-muted">{v.unit ?? ''}</td>
              <td className="text-muted">{refRange(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
