'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Building2, Kanban, KeyRound, LayoutGrid, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plus, UsersRound, X } from 'lucide-react';
import { ROLE_LABEL, can, isClientRole, type MemberRole } from '@/lib/nodd/roles';
import { useNodd } from '@/lib/nodd/store';
import { Bell } from './Bell';
import { BrandLogo, BrandMark } from './Logo';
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

const SIDEBAR_KEY = 'ss-sidebar-open';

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
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const me = people.find((p) => p.id === meId);

  // remember the desktop sidebar choice between visits
  useEffect(() => {
    if (localStorage.getItem(SIDEBAR_KEY) === '1') setExpanded(true); // eslint-disable-line react-hooks/set-state-in-effect -- one-time read of a saved preference
  }, []);

  if (phase === 'loading') return <Splash />;
  if (phase !== 'ready' && publicPage)
    return (
      <div className="min-h-screen bg-paper">
        <div className="flex items-center justify-between px-6 pt-6 md:px-10">
          <Link href="/">
            <BrandLogo size={28} />
          </Link>
          <Link href="/" className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper">
            Sign in
          </Link>
        </div>
        {children}
      </div>
    );
  if (phase !== 'ready' || !me) return <Welcome />;

  const wide = expanded || mobileOpen;
  const closeMobile = () => setMobileOpen(false);
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
  };
  const iconBtn = `flex items-center rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white ${wide ? 'w-full gap-3 px-3 text-sm' : ''}`;

  return (
    <div className="flex min-h-screen bg-paper">
      {/* phone: menu button + dimmed backdrop while the menu is open */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-3 left-3 z-30 grid size-10 place-items-center rounded-xl bg-ink text-paper shadow-card md:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>
      {mobileOpen && <div className="fixed inset-0 z-30 bg-ink/40 md:hidden" onClick={closeMobile} aria-hidden="true" />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col gap-2 bg-ink py-5 transition-[transform,width] duration-200 md:sticky md:top-0 md:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${wide ? 'w-[228px] items-stretch px-3' : 'w-[76px] items-center'}`}
      >
        <div className={`mb-4 flex items-center ${wide ? 'justify-between' : 'flex-col gap-3'}`}>
          <Link href="/" onClick={closeMobile} className={`rounded-2xl ${wide ? 'flex items-center gap-2 text-paper' : 'bg-paper p-1.5'}`} aria-label="Social Share home">
            {wide ? <BrandLogo size={30} dark /> : <BrandMark size={34} />}
          </Link>
          <button
            onClick={toggle}
            className="hidden rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white md:grid"
            title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
            aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {expanded ? <PanelLeftClose className="size-4.5" /> : <PanelLeftOpen className="size-4.5" />}
          </button>
          <button onClick={closeMobile} className="rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white md:hidden" aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        {can(me.access, 'upload') && (
          <button
            onClick={() => {
              closeMobile();
              setUpload(true);
            }}
            className={`group mb-3 flex items-center justify-center rounded-2xl bg-lime font-semibold text-ink transition ${wide ? 'h-11 gap-2 text-sm' : 'size-12 hover:rotate-90'}`}
            aria-label="Upload for review"
            title="Upload for review"
          >
            <Plus className="size-6" strokeWidth={2.6} />
            {wide && 'Upload'}
          </button>
        )}

        {navFor(me.access).map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={closeMobile}
              title={label}
              className={`flex rounded-2xl font-semibold transition ${
                wide ? 'items-center gap-3 px-3 py-2.5 text-sm' : 'w-14 flex-col items-center gap-1 py-2 text-[10px]'
              } ${active ? 'bg-white/12 text-lime' : 'text-white/55 hover:bg-white/6 hover:text-white'}`}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}

        <div className={`mt-auto flex flex-col gap-3 ${wide ? 'items-stretch' : 'items-center'}`}>
          <Bell />
          <div title={`${me.name} · ${ROLE_LABEL[me.access]} · ${workspace?.name ?? ''}`} className={wide ? 'flex items-center gap-3 px-1' : ''}>
            <Avatar name={me.name} color={me.color} size={36} />
            {wide && (
              <span className="min-w-0 text-paper">
                <span className="block truncate text-sm font-semibold">{me.name}</span>
                <span className="block truncate text-xs text-white/50">
                  {ROLE_LABEL[me.access]} · {workspace?.name}
                </span>
              </span>
            )}
          </div>
          <button onClick={() => setPwOpen(true)} className={iconBtn} title="Change password" aria-label="Change password">
            <KeyRound className="size-4.5" />
            {wide && 'Change password'}
          </button>
          <button onClick={signOut} className={iconBtn} title="Sign out" aria-label="Sign out">
            <LogOut className="size-4.5" />
            {wide && 'Sign out'}
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pt-12 md:pt-0">{children}</main>

      {can(me.access, 'upload') && <UploadDialog open={upload} onClose={() => setUpload(false)} />}
      {pwOpen && <ChangePasswordDialog onClose={() => setPwOpen(false)} />}
    </div>
  );
}

export function PageHead({ kicker, title, right }: { kicker?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 px-6 pt-8 pb-6 md:px-10">
      <div>
        {kicker && <div className="mb-1 text-xs font-semibold tracking-[0.14em] text-mute uppercase">{kicker}</div>}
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
