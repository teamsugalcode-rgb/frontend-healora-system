import { cn } from '@/lib/utils';

/** Healora mark: a heart-shaped leaf with a cross, in pink and dark pink. */
export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="hl-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F865A3" />
          <stop offset="1" stopColor="#B0175C" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill="url(#hl-g)" />
      <path
        d="M20 31s-9.5-5.6-9.5-12.3A5.3 5.3 0 0 1 20 15.6a5.3 5.3 0 0 1 9.5 3.1C29.5 25.4 20 31 20 31z"
        fill="#fff"
      />
      <path d="M18.6 18.5h2.8v2.3h2.3v2.8h-2.3v2.3h-2.8v-2.3h-2.3v-2.8h2.3z" fill="#B0175C" />
    </svg>
  );
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="leading-none">
        <span className={cn('block text-xl font-extrabold tracking-tight', light ? 'text-white' : 'text-brand-800')}>Healora</span>
        <span className={cn('mt-0.5 block text-[11px] font-medium', light ? 'text-white/70' : 'text-muted')}>
          Your care, one login away.
        </span>
      </span>
    </span>
  );
}
