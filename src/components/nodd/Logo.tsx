import { APP_NAME } from '@/lib/brand';

// Social Share mark: three connected dots (the classic "share" shape) inside a rounded tile,
// with the last dot in coral as the "approved / sent" signal.
export function BrandMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="11" fill="#14130F" />
      <path d="M13 20.5 26.5 12.5M13 20.5l13.5 8" stroke="#D4FF3A" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="12.5" cy="20.5" r="5" fill="#D4FF3A" />
      <circle cx="27" cy="12" r="4.4" fill="#D4FF3A" />
      <circle cx="27" cy="29" r="4.4" fill="#FF6B4A" />
    </svg>
  );
}

export function BrandLogo({ size = 30, dark = false }: { size?: number; dark?: boolean }) {
  const [first, ...rest] = APP_NAME.split(' ');
  return (
    <span className="inline-flex items-center gap-2 select-none" aria-label={APP_NAME}>
      <BrandMark size={size} />
      <span
        className={`font-display leading-none font-extrabold tracking-tight ${dark ? 'text-paper' : 'text-ink'}`}
        style={{ fontSize: size * 0.72 }}
      >
        {first.toLowerCase()}
        <span className="text-violet">{rest.join(' ').toLowerCase()}</span>
        <span className="text-coral">.</span>
      </span>
    </span>
  );
}
