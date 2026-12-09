'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Mail, Pencil, Phone, Sparkles } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { can, isClientRole } from '@/lib/nodd/roles';
import { assigneeOf, fmtDays, fmtNum, fmtPct, isFinished, summarize } from '@/lib/nodd/stats';
import { useVisibleAssets } from './AssetCard';
import { AssetRow, Empty, Feed, Kpi, Panel, SectionHead } from './dash/parts';
import { EditMemberDialog, RoleChip, call, type TeamData } from './Team';
import { Avatar, Btn } from './ui';

export function MemberProfile({ userId }: { userId: string }) {
  const { people, meId, briefs, refresh } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const all = useVisibleAssets();
  const [data, setData] = useState<TeamData | null>(null);
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await call<TeamData>('/api/team'));
    } catch (x) {
      setErr((x as Error).message);
    }
  }, []);
  useEffect(() => {
    let alive = true;
    call<TeamData>('/api/team')
      .then((d) => alive && setData(d))
      .catch((x) => alive && setErr((x as Error).message));
    return () => {
      alive = false;
    };
  }, []);

  const m = data?.members.find((x) => x.id === userId);
  const person = people.find((p) => p.id === userId);
  if (!data) return <p className="px-6 py-16 text-sm text-mute md:px-10">{err || 'Loading…'}</p>;
  if (!m) {
    return (
      <div className="px-6 py-16 md:px-10">
        <p className="font-display text-2xl font-bold">Person not found</p>
        <Link href="/team" className="mt-4 inline-block font-semibold text-violet hover:underline">
          ← Team
        </Link>
      </div>
    );
  }

  const mine = all.filter((a) => assigneeOf(a) === m.id);
  const open = mine.filter((a) => !isFinished(a)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const finished = mine.filter(isFinished).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const s = summarize(mine);
  const theirBriefs = briefs.filter((b) => b.assigneeId === m.id && (b.status === 'open' || b.status === 'in_progress'));
  const brandOf = (id: string) => data.brands.find((b) => b.id === id);
  const isOwner = can(me.access, 'manageMembers');

  return (
    <div className="pb-16">
      <header className="px-6 pt-8 pb-6 md:px-10">
        <Link href="/team" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-mute hover:text-ink">
          <ArrowLeft className="size-4" /> Team
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={m.name} color={m.color} size={64} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{m.name}</h1>
              <RoleChip role={m.role} />
            </div>
            <p className="text-sm text-mute">
              {m.title || 'No title'}
              {m.joinedAt && ` · joined ${new Date(m.joinedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
            </p>
          </div>
          {isOwner && m.id !== me.id && (
            <Btn variant="ink" className="ml-auto" onClick={() => setEdit(true)}>
              <Pencil className="size-4" /> Edit
            </Btn>
          )}
        </div>
      </header>

      {!isClientRole(m.role) && (
        <div className="grid grid-cols-2 gap-3 px-6 md:grid-cols-5 md:px-10">
          <Kpi n={open.length} label="open pieces" tone="bg-violet" />
          <Kpi n={s.overdue} label="overdue" tone="bg-stop" />
          <Kpi n={fmtDays(s.avgApprovalDays)} label="average time to approval" />
          <Kpi n={fmtNum(s.avgRounds)} label="versions per approval" />
          <Kpi n={fmtPct(s.firstTimeRate)} label="approved first time" />
        </div>
      )}

      <div className="mt-10 grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          <section>
            <SectionHead title="Current work" count={open.length + theirBriefs.length} />
            {open.length || theirBriefs.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {theirBriefs.map((b) => (
                  <div key={b.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
                    <span className="size-2.5 shrink-0 rounded-full bg-violet" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{b.title}</span>
                      <span className="text-xs text-mute">
                        Request · {brandOf(b.brandId)?.name} · {b.status === 'open' ? 'not started' : 'in progress'}
                      </span>
                    </span>
                    {b.due && <span className="text-xs text-mute">due {b.due}</span>}
                  </div>
                ))}
                {open.map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing on their plate.</Empty>
            )}
          </section>
          <section>
            <SectionHead title="History" count={finished.length} hint="approved or rejected" />
            {finished.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {finished.slice(0, 15).map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>No finished work yet.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          <Panel title="Info">
            <ul className="space-y-2 text-sm text-ink-2">
              <li className="flex items-center gap-2">
                <Mail className="size-3.5 text-mute" />
                <a href={`mailto:${m.email}`} className="hover:underline">
                  {m.email}
                </a>
              </li>
              {m.phone && (
                <li className="flex items-center gap-2">
                  <Phone className="size-3.5 text-mute" /> {m.phone}
                </li>
              )}
              {m.skills && (
                <li className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 size-3.5 text-mute" /> {m.skills}
                </li>
              )}
            </ul>
          </Panel>
          <Panel title="Clients">
            {m.role === 'owner' ? (
              <p className="text-sm text-mute">All clients</p>
            ) : m.brandIds.length ? (
              <ul className="space-y-2">
                {m.brandIds.map((id) => {
                  const b = brandOf(id);
                  return b ? (
                    <li key={id}>
                      <Link href={`/clients/${id}`} className="flex items-center gap-2 text-sm font-semibold hover:underline">
                        <span className="size-2.5 rounded-full" style={{ background: b.color }} /> {b.name}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            ) : (
              <p className="text-sm font-semibold text-coral">No clients assigned</p>
            )}
          </Panel>
          {person && (
            <Panel title="Recent activity">
              <Feed assets={mine} limit={10} />
            </Panel>
          )}
        </aside>
      </div>

      {edit && (
        <EditMemberDialog
          member={m}
          brands={data.brands}
          onClose={() => setEdit(false)}
          onSaved={async () => {
            setEdit(false);
            await Promise.all([load(), refresh()]);
          }}
        />
      )}
    </div>
  );
}
