// Nodd brand mark: a speech bubble whose inside is a "nod" tick.
// Feedback (bubble) + approval (tick) in one shape.

export function NoddMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M8 4h24a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H17l-7.2 5.4c-.7.5-1.8 0-1.8-.9V32a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z"
        fill="#14130F"
      />
      <path
        d="M12.5 18.5l5 5 10-10.5"
        stroke="#D4FF3A"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="31" cy="9.5" r="2.4" fill="#FF6B4A" />
    </svg>
  );
}

export function NoddLogo({ size = 30, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 select-none">
      <NoddMark size={size} />
      <span
        className={`font-display font-extrabold tracking-tight leading-none ${dark ? 'text-paper' : 'text-ink'}`}
        style={{ fontSize: size * 0.82 }}
      >
        nodd<span className="text-coral">.</span>
      </span>
    </span>
  );
}
