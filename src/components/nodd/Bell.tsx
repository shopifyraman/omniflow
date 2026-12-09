'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell as BellIcon, CheckCheck, Settings2 } from 'lucide-react';
import { ago, useNodd } from '@/lib/nodd/store';
import type { AppNotification } from '@/lib/nodd/types';
import { Btn, Modal } from './ui';

const POLL_MS = 30_000;

const TYPE_DOT: Record<string, string> = {
  review: 'bg-amber',
  decision: 'bg-go',
  comment: 'bg-violet',
  mention: 'bg-coral',
  brief: 'bg-violet',
  reminder: 'bg-stop',
};

/** The bell in the side rail: unread count, the list, and email settings. */
export function Bell() {
  const router = useRouter();
  const refresh = useNodd((s) => s.refresh);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  // -1 until the first load, so opening the app doesn't trigger an extra refresh
  const lastUnread = useRef(-1);
  const box = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications');
      if (!res.ok) return;
      const data = (await res.json()) as { unread: number; items: AppNotification[] };
      setItems(data.items);
      setUnread(data.unread);
      // something new happened: refresh the desk too, so it stays live
      if (lastUnread.current >= 0 && data.unread > lastUnread.current) void refresh().catch(() => {});
      lastUnread.current = data.unread;
    } catch {
      /* offline: try again next tick */
    }
  }, [refresh]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const markRead = async (body: { ids?: string[]; all?: boolean }) => {
    setItems((xs) => xs.map((n) => (body.all || body.ids?.includes(n.id) ? { ...n, read: true } : n)));
    setUnread((u) => (body.all ? 0 : Math.max(0, u - (body.ids?.length ?? 0))));
    lastUnread.current = body.all ? 0 : Math.max(0, lastUnread.current - (body.ids?.length ?? 0));
    await fetch('/api/notifications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => {});
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`relative grid size-11 place-items-center rounded-2xl transition ${open ? 'bg-white/12 text-lime' : 'text-white/60 hover:bg-white/6 hover:text-white'}`}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        title="Notifications"
      >
        <BellIcon className="size-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-coral px-1 text-[10px] leading-5 font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed bottom-4 left-[84px] z-50 flex max-h-[min(640px,calc(100vh-32px))] w-[380px] max-w-[calc(100vw-96px)] animate-rise flex-col rounded-3xl border border-line bg-card text-ink shadow-pop">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3">
            <h3 className="font-display text-lg font-bold">Notifications</h3>
            {unread > 0 && <span className="rounded-full bg-coral/15 px-2 text-xs font-bold text-coral">{unread} new</span>}
            <div className="ml-auto flex gap-1">
              {unread > 0 && (
                <button onClick={() => markRead({ all: true })} className="rounded-lg p-1.5 text-mute hover:bg-ink/5 hover:text-ink" title="Mark all read" aria-label="Mark all read">
                  <CheckCheck className="size-4" />
                </button>
              )}
              <button
                onClick={() => {
                  setSettings(true);
                  setOpen(false);
                }}
                className="rounded-lg p-1.5 text-mute hover:bg-ink/5 hover:text-ink"
                title="Notification settings"
                aria-label="Notification settings"
              >
                <Settings2 className="size-4" />
              </button>
            </div>
          </div>
          <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  onClick={() => {
                    if (!n.read) void markRead({ ids: [n.id] });
                    setOpen(false);
                    router.push(n.link || '/');
                  }}
                  className={`flex w-full gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-paper ${n.read ? 'opacity-60' : ''}`}
                >
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-line' : (TYPE_DOT[n.type] ?? 'bg-violet')}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    {n.body && <span className="line-clamp-2 block text-xs whitespace-pre-line text-ink-2">{n.body}</span>}
                    <span className="block text-[11px] text-mute">{ago(n.at)}</span>
                  </span>
                </button>
              </li>
            ))}
            {!items.length && <li className="px-4 py-10 text-center text-sm text-mute">No notifications yet.</li>}
          </ul>
        </div>
      )}

      {settings && <NotifySettings onClose={() => setSettings(false)} />}
    </div>
  );
}

interface Prefs {
  email: boolean;
  digest: boolean;
  off: string[];
}

function NotifySettings({ onClose }: { onClose: () => void }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [types, setTypes] = useState<Record<string, string>>({});
  const [mailOn, setMailOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/notifications/settings')
      .then((r) => r.json())
      .then((d) => {
        setPrefs(d.prefs);
        setTypes(d.types ?? {});
        setMailOn(Boolean(d.mailEnabled));
      })
      .catch(() => setErr('Could not load your settings.'));
  }, []);

  const save = async () => {
    if (!prefs) return;
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/notifications/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(prefs) });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not save.');
      onClose();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Notification settings">
      {!prefs ? (
        <p className="text-sm text-mute">{err || 'Loading…'}</p>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-mute">The bell always shows everything. These settings decide what also comes by email.</p>
          {!mailOn && <p className="rounded-xl bg-amber/15 px-3 py-2 text-xs text-[#8a5a00]">Email is not set up on this server yet, so only the bell works.</p>}
          <div className="divide-y divide-line rounded-2xl border border-line px-3">
            <Toggle on={prefs.email} onChange={(v) => setPrefs({ ...prefs, email: v })} label="Email me" hint="Turn off to only use the bell." />
            <Toggle
              on={prefs.digest}
              onChange={(v) => setPrefs({ ...prefs, digest: v })}
              label="One daily digest instead of many emails"
              hint="A single summary email once a day."
            />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-ink-2">Email me about</p>
            <div className="rounded-2xl border border-line px-3">
              {Object.entries(types).map(([k, label]) => (
                <Toggle
                  key={k}
                  on={!prefs.off.includes(k)}
                  onChange={(v) => setPrefs({ ...prefs, off: v ? prefs.off.filter((x) => x !== k) : [...prefs.off, k] })}
                  label={label}
                />
              ))}
            </div>
          </div>
          {err && <p className="text-sm font-medium text-stop">{err}</p>}
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={onClose}>
              Cancel
            </Btn>
            <Btn variant="ink" onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-start gap-3 rounded-2xl px-1 py-2 text-left hover:bg-paper/60">
      <span className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${on ? 'bg-ink' : 'bg-line'}`}>
        <span className={`size-4 rounded-full bg-white transition ${on ? 'translate-x-4 bg-lime' : ''}`} />
      </span>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-mute">{hint}</span>}
      </span>
    </button>
  );
}
