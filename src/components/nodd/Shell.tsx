'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Kanban, LayoutGrid, LogOut, Plus } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { NoddLogo, NoddMark } from './Logo';
import { Avatar, Splash } from './ui';
import { UploadDialog } from './UploadDialog';
import { Welcome } from './Welcome';

const NAV = [
  { href: '/', label: 'Desk', icon: LayoutGrid },
  { href: '/board', label: 'Board', icon: Kanban },
  { href: '/guide', label: 'Guide', icon: BookOpen },
];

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

        <button
          onClick={() => setUpload(true)}
          className="group mb-3 grid size-12 place-items-center rounded-2xl bg-lime text-ink transition hover:rotate-90"
          aria-label="Upload for review"
          title="Upload for review"
        >
          <Plus className="size-6" strokeWidth={2.6} />
        </button>

        {NAV.map(({ href, label, icon: Icon }) => {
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
          <div title={`${me.name} · ${workspace?.name ?? ''}`}>
            <Avatar name={me.name} color={me.color} size={36} />
          </div>
          <button onClick={signOut} className="rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white" title="Sign out" aria-label="Sign out">
            <LogOut className="size-4.5" />
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>

      <UploadDialog open={upload} onClose={() => setUpload(false)} />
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
