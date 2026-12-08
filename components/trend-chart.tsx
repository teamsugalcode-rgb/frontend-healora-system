'use client';

import { formatDate } from '@/lib/format';

export interface TrendSeries {
  name: string;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  points: { date: string; value: number; flag: string | null }[];
}

/** Line chart of one parameter over time with the reference band shaded (FR-7.7). */
export function TrendChart({ series }: { series: TrendSeries }) {
  const W = 640;
  const H = 220;
  const pad = { l: 44, r: 16, t: 16, b: 34 };
  const pts = series.points;
  const values = [...pts.map((p) => p.value), series.refLow, series.refHigh].filter((v): v is number => v !== null);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  min -= span * 0.12;
  max += span * 0.12;
  const x = (i: number) => pad.l + (pts.length === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (pts.length - 1));
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: 4 }, (_, i) => min + ((max - min) * i) / 3);

  return (
    <figure>
      <figcaption className="mb-2 text-sm font-semibold text-brand-900">
        {series.name} {series.unit && <span className="font-normal text-muted">({series.unit})</span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${series.name} trend: ${pts.map((p) => `${formatDate(p.date)} ${p.value}`).join(', ')}`}>
        {(series.refLow !== null || series.refHigh !== null) && (
          <rect
            x={pad.l}
            width={W - pad.l - pad.r}
            y={y(series.refHigh ?? max)}
            height={y(series.refLow ?? min) - y(series.refHigh ?? max)}
            fill="#FFE2EE"
            opacity={0.7}
          />
        )}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#FFE2EE" />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6E5563">
              {Number(t.toFixed(2))}
            </text>
          </g>
        ))}
        <polyline fill="none" stroke="#B0175C" strokeWidth={2.5} points={pts.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.value)} r={5} fill={p.flag ? '#EC4089' : '#B0175C'} stroke="#fff" strokeWidth={2} />
            <text x={x(i)} y={y(p.value) - 10} textAnchor="middle" fontSize="11" fontWeight={600} fill="#701240">
              {p.value}
            </text>
            <text x={x(i)} y={H - 12} textAnchor="middle" fontSize="11" fill="#6E5563">
              {formatDate(p.date)}
            </text>
          </g>
        ))}
      </svg>
      <p className="mt-1 text-xs text-muted">Shaded band: reference range. Pink dots are outside the range.</p>
    </figure>
  );
}
