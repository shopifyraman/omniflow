'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Building2, Kanban, KeyRound, LayoutGrid, LogOut, Plus, UsersRound, X } from 'lucide-react';
import { ROLE_LABEL, can, isClientRole, type MemberRole } from '@/lib/nodd/roles';
import { useNodd } from '@/lib/nodd/store';
import { Bell } from './Bell';
import { NoddLogo, NoddMark } from './Logo';
import { Avatar, Btn, Field, Splash, inputCls } from './ui';
import { UploadDialog } from './UploadDialog';
import { Welcome } from './Welcome';

function navFor(role: MemberRole) {
  const client = isClientRole(role);
  return [
    { href: '/', label: client ? 'Home' : 'Desk', icon: LayoutGrid },
    { href: '/board', label: 'Board', icon: Kanban },
    ...(client ? [] : [{ href: '/clients', label: 'Clients', icon: Building2 }]),
    { href: '/team', label: client ? 'People' : 'Team', icon: UsersRound },
    { href: '/guide', label: 'Guide', icon: BookOpen },
  ];
}

/** Starts the auth listener once and returns the current phase. */
export function useSession() {
  const init = useNodd((s) => s.init);
  useEffect(() => init(), [init]);
  return useNodd((s) => s.phase);
}

/** Signed-in frame: dark icon rail on the left, page on the right. */
export function Shell({ children, publicPage = false }: { children: ReactNode; publicPage?: boolean }) {
  const phase = useSession();
  const path = usePathname();
  const { meId, people, workspace, signOut } = useNodd();
  const [upload, setUpload] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const me = people.find((p) => p.id === meId);

  if (phase === 'loading') return <Splash />;
  if (phase !== 'ready' && publicPage)
    return (
      <div className="min-h-screen bg-paper">
        <div className="flex items-center justify-between px-6 pt-6 md:px-10">
          <Link href="/">
            <NoddLogo size={28} />
          </Link>
          <Link href="/" className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper">
            Open Nodd
          </Link>
        </div>
        {children}
      </div>
    );
  if (phase !== 'ready' || !me) return <Welcome />;

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="sticky top-0 flex h-screen w-[76px] shrink-0 flex-col items-center gap-2 bg-ink py-5">
        <Link href="/" className="mb-4 rounded-2xl bg-paper p-1.5" aria-label="Nodd home">
          <NoddMark size={34} />
        </Link>

        {can(me.access, 'upload') && (
          <button
            onClick={() => setUpload(true)}
            className="group mb-3 grid size-12 place-items-center rounded-2xl bg-lime text-ink transition hover:rotate-90"
            aria-label="Upload for review"
            title="Upload for review"
          >
            <Plus className="size-6" strokeWidth={2.6} />
          </button>
        )}

        {navFor(me.access).map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex w-14 flex-col items-center gap-1 rounded-2xl py-2 text-[10px] font-semibold transition ${
                active ? 'bg-white/12 text-lime' : 'text-white/55 hover:bg-white/6 hover:text-white'
              }`}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}

        <div className="mt-auto flex flex-col items-center gap-3">
          <Bell />
          <div title={`${me.name} · ${ROLE_LABEL[me.access]} · ${workspace?.name ?? ''}`}>
            <Avatar name={me.name} color={me.color} size={36} />
          </div>
          <button
            onClick={() => setPwOpen(true)}
            className="rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white"
            title="Change password"
            aria-label="Change password"
          >
            <KeyRound className="size-4.5" />
          </button>
          <button onClick={signOut} className="rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>

      {can(me.access, 'upload') && <UploadDialog open={upload} onClose={() => setUpload(false)} />}
      {pwOpen && <ChangePasswordDialog onClose={() => setPwOpen(false)} />}
    </div>
  );
}

export function PageHead({ kicker, title, right }: { kicker?: string; title: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-8 pb-6 md:px-10">
      <div>
        {kicker && <p className="mb-1 text-xs font-semibold tracking-[0.14em] text-mute uppercase">{kicker}</p>}
        <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
      </div>
      {right}
    </header>
  );
}

function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (newPassword.length < 6) {
      setErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirm) {
      setErr('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change password.');
      setDone(true);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Change password</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-mute hover:bg-paper" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        {done ? (
          <div className="mt-4">
            <p className="text-sm font-medium text-go">Your password has been updated.</p>
            <Btn variant="ink" className="mt-5 w-full" onClick={onClose}>
              Done
            </Btn>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <Field label="Current password" hint="Leave blank if you signed up with Google.">
              <input
                type="password"
                autoComplete="current-password"
                className={inputCls}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </Field>
            <Field label="New password" hint="At least 6 characters.">
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className={inputCls}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </Field>
            <Field label="Confirm new password">
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className={inputCls}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </Field>
            {err && <p className="text-sm font-medium text-stop">{err}</p>}
            <div className="flex gap-2 pt-1">
              <Btn type="button" variant="line" className="flex-1" onClick={onClose}>
                Cancel
              </Btn>
              <Btn type="submit" variant="ink" className="flex-1" disabled={busy}>
                {busy ? 'Saving…' : 'Save password'}
              </Btn>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
