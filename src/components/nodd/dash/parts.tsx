'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Inbox, Play, Upload, X } from 'lucide-react';
import { ago, dueLabel, personColor, personName, useNodd } from '@/lib/nodd/store';
import { can, isTeamRole } from '@/lib/nodd/roles';
import { CHANNELS, FORMATS, type Asset, type Brief, type Person } from '@/lib/nodd/types';
import { Avatar, Btn, Field, Modal, STATUS_META, inputCls } from '../ui';
import { UploadDialog } from '../UploadDialog';

export function Kpi({ n, label, tone, hint }: { n: ReactNode; label: string; tone?: string; hint?: string }) {
  return (
    <div className="rounded-3xl border border-line bg-card px-4 py-3.5" title={hint}>
      <div className="flex items-center gap-2">
        {tone && <span className={`size-2 rounded-full ${tone}`} />}
        <span className="font-display text-[28px] leading-none font-extrabold">{n}</span>
      </div>
      <p className="mt-1.5 text-xs text-mute">{label}</p>
    </div>
  );
}

export function SectionHead({ title, count, hint, tone, right }: { title: string; count?: number; hint?: string; tone?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-3">
      {tone && <span className={`size-2.5 rounded-full ${tone}`} />}
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {count !== undefined && <span className="font-mono text-sm text-mute">{count}</span>}
      {hint && <span className="hidden text-sm text-mute md:inline">— {hint}</span>}
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-dashed border-line px-5 py-6 text-sm text-mute">
      <Inbox className="size-5 shrink-0" /> {children}
    </div>
  );
}

export function Panel({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

/** "What happened" feed for the pieces this person can see. */
export function Feed({ assets, limit = 14 }: { assets: Asset[]; limit?: number }) {
  const { events, people } = useNodd();
  const ids = new Set(assets.map((a) => a.id));
  const feed = events.filter((e) => ids.has(e.assetId)).slice(0, limit);
  return (
    <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:w-px before:bg-line">
      {feed.map((e) => {
        const a = assets.find((x) => x.id === e.assetId);
        return (
          <li key={e.id} className="relative flex gap-3">
            <Avatar name={personName(people, e.by)} color={personColor(people, e.by)} size={27} ring />
            <div className="min-w-0 text-sm">
              <p>
                <span className="font-semibold">{personName(people, e.by).split(' ')[0]}</span> {e.text}
              </p>
              <Link href={`/a/${e.assetId}`} className="block truncate text-xs text-mute hover:text-ink hover:underline">
                {a?.title} · {ago(e.at)}
              </Link>
            </div>
          </li>
        );
      })}
      {!feed.length && <li className="text-sm text-mute">Quiet so far.</li>}
    </ol>
  );
}

/** A compact row for a piece: thumbnail-free, good for long lists. */
export function AssetRow({ asset, action }: { asset: Asset; action?: ReactNode }) {
  const { brands, people } = useNodd();
  const brand = brands.find((b) => b.id === asset.brandId);
  const due = dueLabel(asset.due);
  const m = STATUS_META[asset.status];
  const v = asset.versions[asset.versions.length - 1];
  const finished = asset.status === 'approved' || asset.status === 'rejected';
  const who = asset.assigneeId || asset.ownerId;
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
      <span className={`size-2.5 shrink-0 rounded-full ${m.dot}`} title={m.label} />
      <Link href={`/a/${asset.id}`} className="min-w-[160px] flex-1 hover:underline">
        <p className="truncate font-semibold">{asset.title}</p>
        <p className="flex items-center gap-1.5 text-xs text-mute">
          <span className="size-2 rounded-full" style={{ background: brand?.color }} />
          {brand?.name} · {asset.format} · V{v.n}
        </p>
      </Link>
      <span className="hidden items-center gap-1.5 text-xs text-mute sm:flex">
        <Avatar name={personName(people, who)} color={personColor(people, who)} size={20} />
        {personName(people, who).split(' ')[0]}
      </span>
      {!finished && <span className={`w-24 text-right text-xs ${due.late ? 'font-semibold text-stop' : 'text-mute'}`}>{due.text}</span>}
      {action}
    </div>
  );
}

// ---------- content requests (briefs) ----------

export const BRIEF_STATUS: Record<Brief['status'], { label: string; chip: string }> = {
  open: { label: 'New', chip: 'bg-violet/12 text-violet' },
  in_progress: { label: 'In progress', chip: 'bg-amber/15 text-[#8a5a00]' },
  done: { label: 'Delivered', chip: 'bg-go/15 text-go' },
  cancelled: { label: 'Cancelled', chip: 'bg-ink/8 text-mute' },
};

/** Team people who work on a client: candidates to assign work to. */
export function assignable(people: Person[], brandId: string) {
  return people.filter((p) => isTeamRole(p.access) && (p.access === 'owner' || p.brandIds.includes(brandId)));
}

export function BriefCard({ brief }: { brief: Brief }) {
  const { brands, people, meId, updateBrief } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const brand = brands.find((b) => b.id === brief.brandId);
  const [upload, setUpload] = useState(false);
  const [err, setErr] = useState('');
  const manager = can(me.access, 'manageBrands');
  const mine = brief.assigneeId === me.id;
  const due = dueLabel(brief.due);
  const s = BRIEF_STATUS[brief.status];
  const live = brief.status === 'open' || brief.status === 'in_progress';

  const run = (p: Promise<unknown>) => p.catch((x) => setErr((x as Error).message));

  return (
    <div className="rounded-3xl border border-line bg-card p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-violet/10 text-violet">
          <ClipboardList className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="size-2 rounded-full" style={{ background: brand?.color }} /> {brand?.name}
            </span>
            · {brief.format} · {brief.channel}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s.chip}`}>{s.label}</span>
          </div>
          <p className="mt-0.5 font-display text-[17px] leading-snug font-bold">{brief.title}</p>
          {brief.details && <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-ink-2">{brief.details}</p>}
          {brief.references && (
            <p className="mt-1 truncate text-xs text-violet">
              {/^https?:\/\//.test(brief.references) ? (
                <a href={brief.references} target="_blank" rel="noreferrer" className="hover:underline">
                  {brief.references}
                </a>
              ) : (
                brief.references
              )}
            </p>
          )}
          <p className="mt-2 text-xs text-mute">
            Asked by {brief.createdByName || 'someone'} · {ago(brief.createdAt)}
            {brief.due && live && <span className={due.late ? 'font-semibold text-stop' : ''}> · {due.text}</span>}
          </p>
        </div>
      </div>

      {live && (isTeamRole(me.access) || brief.createdBy === me.id) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {manager ? (
            <select
              className="rounded-xl border border-line bg-paper/60 px-2.5 py-1.5 text-xs font-semibold"
              value={brief.assigneeId}
              onChange={(e) => run(updateBrief(brief.id, { assigneeId: e.target.value }))}
              aria-label="Assign to"
            >
              <option value="">Unassigned</option>
              {assignable(people, brief.brandId).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : brief.assigneeId ? (
            <span className="flex items-center gap-1.5 text-xs text-mute">
              <Avatar name={personName(people, brief.assigneeId)} color={personColor(people, brief.assigneeId)} size={20} />
              {mine ? 'You' : personName(people, brief.assigneeId)}
            </span>
          ) : (
            <span className="text-xs text-mute">Not assigned yet</span>
          )}
          {(mine || manager) && brief.status === 'open' && isTeamRole(me.access) && (
            <Btn variant="line" className="py-1.5 text-xs" onClick={() => run(updateBrief(brief.id, { status: 'in_progress' }))}>
              <Play className="size-3.5" /> Start
            </Btn>
          )}
          {can(me.access, 'upload') && (mine || manager) && (
            <Btn variant="lime" className="py-1.5 text-xs" onClick={() => setUpload(true)}>
              <Upload className="size-3.5" /> Upload work
            </Btn>
          )}
          {(manager || (brief.createdBy === me.id && brief.status === 'open')) && (
            <button
              onClick={() => confirm('Cancel this request?') && run(updateBrief(brief.id, { status: 'cancelled' }))}
              className="ml-auto rounded-lg p-1.5 text-mute hover:bg-stop/10 hover:text-stop"
              aria-label="Cancel request"
              title="Cancel request"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      )}
      {brief.status === 'done' && brief.assetId && (
        <Link href={`/a/${brief.assetId}`} className="mt-3 block text-sm font-semibold text-violet hover:underline">
          See the delivered work →
        </Link>
      )}
      {err && <p className="mt-2 text-xs font-medium text-stop">{err}</p>}
      {upload && <UploadDialog open onClose={() => setUpload(false)} brief={brief} />}
    </div>
  );
}

export function BriefDialog({ open, onClose, brandId }: { open: boolean; onClose: () => void; brandId?: string }) {
  const { brands, people, meId, createBrief } = useNodd();
  const me = people.find((p) => p.id === meId);
  const choices = brands.filter((b) => b.status !== 'archived');
  const [form, setForm] = useState({
    title: '',
    details: '',
    format: 'Post',
    channel: 'Instagram',
    due: '',
    references: '',
    brandId: brandId ?? '',
    assigneeId: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });
  const brand = form.brandId || brandId || choices[0]?.id || '';
  const manager = !!me && can(me.access, 'manageBrands');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await createBrief({ ...form, brandId: brand, title: form.title.trim() });
      setForm({ ...form, title: '', details: '', references: '', due: '' });
      onClose();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Request new content" width="max-w-xl">
      <form onSubmit={submit} className="space-y-4">
        <Field label="What do you need?">
          <input className={inputCls} value={form.title} onChange={set('title')} placeholder="3 Diwali offer posts" required autoFocus />
        </Field>
        <Field label="Details" hint="Message, offer, text to use, anything the team should know.">
          <textarea className={inputCls} rows={4} value={form.details} onChange={set('details')} placeholder="20% off on all sweets, 1–5 Nov. Use our gold theme." />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Format">
            <select className={inputCls} value={form.format} onChange={set('format')}>
              {FORMATS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </Field>
          <Field label="Platform">
            <select className={inputCls} value={form.channel} onChange={set('channel')}>
              {CHANNELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Needed by">
            <input type="date" className={inputCls} value={form.due} onChange={set('due')} />
          </Field>
        </div>
        <Field label="Reference link (optional)" hint="A Drive folder, a post you like, a Pinterest board…">
          <input className={inputCls} value={form.references} onChange={set('references')} placeholder="https://" />
        </Field>
        {!brandId && choices.length > 1 && (
          <Field label="Client">
            <select className={inputCls} value={brand} onChange={set('brandId')}>
              {choices.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {manager && brand && (
          <Field label="Assign to (optional)">
            <select className={inputCls} value={form.assigneeId} onChange={set('assigneeId')}>
              <option value="">Decide later</option>
              {assignable(people, brand).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        {err && <p className="text-sm font-medium text-stop">{err}</p>}
        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Btn type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="lime" disabled={busy || !brand}>
            {busy ? 'Sending…' : 'Send request'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

// ---------- calendar ----------

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Month view of pieces by their due date. */
export function MonthCalendar({ assets }: { assets: Asset[] }) {
  const [offset, setOffset] = useState(0);
  const { first, days } = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const lead = (first.getDay() + 6) % 7; // Monday first
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const cells: (string | null)[] = Array.from({ length: lead }, () => null);
    for (let d = 1; d <= count; d++) {
      const date = new Date(first.getFullYear(), first.getMonth(), d);
      cells.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (cells.length % 7) cells.push(null);
    return { first, days: cells };
  }, [offset]);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="rounded-3xl border border-line bg-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <CalendarDays className="size-4 text-violet" />
        <h3 className="font-display text-lg font-bold">{first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h3>
        <div className="ml-auto flex gap-1">
          <button onClick={() => setOffset(offset - 1)} className="rounded-lg p-1.5 text-mute hover:bg-ink/5" aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </button>
          <button onClick={() => setOffset(0)} className="rounded-lg px-2 text-xs font-semibold text-mute hover:bg-ink/5">
            Today
          </button>
          <button onClick={() => setOffset(offset + 1)} className="rounded-lg p-1.5 text-mute hover:bg-ink/5" aria-label="Next month">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-mute">
        {WEEK.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((iso, i) => {
          const items = iso ? assets.filter((a) => a.due === iso) : [];
          return (
            <div
              key={i}
              className={`min-h-[64px] rounded-xl p-1 text-left ${iso ? 'bg-paper/70' : ''} ${iso === todayIso ? 'ring-2 ring-ink' : ''}`}
            >
              {iso && <span className="block px-1 text-[11px] font-semibold text-mute">{Number(iso.slice(8))}</span>}
              {items.slice(0, 3).map((a) => (
                <Link
                  key={a.id}
                  href={`/a/${a.id}`}
                  title={`${a.title} · ${STATUS_META[a.status].label}`}
                  className="mt-0.5 flex items-center gap-1 truncate rounded-md bg-card px-1 py-0.5 text-[10px] font-semibold hover:bg-lime/50"
                >
                  <span className={`size-1.5 shrink-0 rounded-full ${STATUS_META[a.status].dot}`} />
                  <span className="truncate">{a.title}</span>
                </Link>
              ))}
              {items.length > 3 && <span className="block px-1 text-[10px] text-mute">+{items.length - 3} more</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function greet() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
