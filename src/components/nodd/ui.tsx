'use client';

import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { CircleCheck, CircleX, Eye, EyeOff, PenLine, X } from 'lucide-react';
import type { Status } from '@/lib/nodd/types';

// ---------- avatar ----------
export function Avatar({ name, color, size = 28, ring = false }: { name: string; color: string; size?: number; ring?: boolean }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${ring ? 'ring-2 ring-card' : ''}`}
      style={{ width: size, height: size, background: color, fontSize: size * 0.38 }}
    >
      {initials}
    </span>
  );
}

// ---------- status ----------
export const STATUS_META: Record<Status, { label: string; dot: string; chip: string; icon: typeof Eye }> = {
  in_review: { label: 'Waiting for approval', dot: 'bg-amber', chip: 'bg-amber/15 text-[#8a5a00]', icon: Eye },
  changes: { label: 'Changes asked', dot: 'bg-coral', chip: 'bg-coral/15 text-[#b23a1f]', icon: PenLine },
  approved: { label: 'Approved', dot: 'bg-go', chip: 'bg-go/15 text-go', icon: CircleCheck },
  rejected: { label: 'Rejected', dot: 'bg-stop', chip: 'bg-stop/12 text-stop', icon: CircleX },
};

export function StatusPill({ status, size = 'sm' }: { status: Status; size?: 'sm' | 'md' }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${m.chip} ${
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <Icon className={size === 'sm' ? 'size-3' : 'size-3.5'} strokeWidth={2.5} />
      {m.label}
    </span>
  );
}

// ---------- button ----------
type BtnVariant = 'ink' | 'lime' | 'ghost' | 'line' | 'go' | 'coral' | 'stop';
const BTN: Record<BtnVariant, string> = {
  ink: 'bg-ink text-paper hover:bg-ink-2',
  lime: 'bg-lime text-ink hover:brightness-95',
  ghost: 'text-ink-2 hover:bg-ink/5',
  line: 'border border-line bg-card text-ink hover:border-ink/30',
  go: 'bg-go text-white hover:brightness-110',
  coral: 'bg-coral text-white hover:brightness-105',
  stop: 'border border-stop/30 text-stop hover:bg-stop/8',
};

export function Btn({
  variant = 'ink',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-40 ${BTN[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

// ---------- modal ----------
export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${width} animate-rise rounded-3xl bg-card shadow-pop`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-mute hover:bg-ink/5" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-line bg-paper/60 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-mute/70 focus:border-ink/40 focus:bg-card';

export function PasswordInput({ className = '', ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className={`${inputCls} pr-10 ${className}`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-mute hover:text-ink"
        aria-label={show ? 'Hide password' : 'Show password'}
        title={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-mute">{hint}</span>}
    </label>
  );
}

export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-paper">
      <div className="size-8 animate-spin rounded-full border-2 border-ink/15 border-t-ink" />
    </div>
  );
}
