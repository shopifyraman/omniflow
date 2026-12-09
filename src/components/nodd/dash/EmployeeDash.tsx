'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, MessageCircle, Upload } from 'lucide-react';
import { ago, personColor, personName, useNodd } from '@/lib/nodd/store';
import { assigneeOf, inThisMonth, isDueToday, isOverdue, latest } from '@/lib/nodd/stats';
import type { Asset } from '@/lib/nodd/types';
import { AssetCard, useVisibleAssets } from '../AssetCard';
import { PageHead } from '../Shell';
import { UploadDialog } from '../UploadDialog';
import { Avatar, Btn } from '../ui';
import { AssetRow, BriefCard, Empty, Feed, Kpi, Panel, SectionHead, greet } from './parts';

/** Home for employees: my tasks, grouped by what I need to do next. */
export function EmployeeDash() {
  const { people, meId, briefs, comments } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const all = useVisibleAssets();
  const [uploadFor, setUploadFor] = useState<Asset | null>(null);
  const [showAll, setShowAll] = useState(false);

  // "mine" = assigned to me; with showAll, everything on my clients
  const mine = showAll ? all : all.filter((a) => assigneeOf(a) === me.id);
  const todo = briefs.filter((b) => (b.status === 'open' || b.status === 'in_progress') && (b.assigneeId === me.id || (showAll && !b.assigneeId)));
  const changes = mine.filter((a) => a.status === 'changes');
  const waiting = mine.filter((a) => a.status === 'in_review');
  const done = mine
    .filter((a) => a.status === 'approved' || a.status === 'rejected')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const urgent = mine.filter((a) => isOverdue(a) || isDueToday(a)).sort((a, b) => a.due.localeCompare(b.due));

  // newest client comments on the current version of my pieces
  const mineIds = new Map(mine.map((a) => [a.id, a]));
  const clientNotes = comments
    .filter((c) => {
      const a = mineIds.get(c.assetId);
      return a && c.versionId === latest(a).id && c.by !== me.id && (c.by.startsWith('guest:') || people.find((p) => p.id === c.by)?.role === 'client');
    })
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  const fixBtn = (a: Asset) => (
    <Btn variant="lime" className="py-1.5 text-xs" onClick={() => setUploadFor(a)}>
      <Upload className="size-3.5" /> Upload V{a.versions.length + 1}
    </Btn>
  );

  return (
    <div className="pb-16">
      <PageHead
        kicker="My work"
        title={
          <>
            {greet()}, {me.name.split(' ')[0]}.
          </>
        }
        right={
          <div className="flex rounded-xl border border-line bg-card p-1 text-sm">
            {[
              [false, 'Assigned to me'],
              [true, 'All my clients'],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                onClick={() => setShowAll(v as boolean)}
                className={`rounded-lg px-3 py-1 font-semibold transition ${showAll === v ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
              >
                {label as string}
              </button>
            ))}
          </div>
        }
      />

      {!me.brandIds.length && (
        <div className="mx-6 mb-8 rounded-3xl border border-amber/40 bg-amber/10 px-5 py-4 text-sm md:mx-10">
          <span className="font-semibold">No clients assigned to you yet.</span> Ask the owner to add you to a client on the Team page.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 px-6 md:grid-cols-4 md:px-10">
        <Kpi n={todo.length} label="requests to do" tone="bg-violet" />
        <Kpi n={changes.length} label="changes to make" tone="bg-coral" />
        <Kpi n={waiting.length} label="waiting on client" tone="bg-amber" />
        <Kpi n={done.filter((a) => a.status === 'approved' && inThisMonth(a.updatedAt)).length} label="approved this month" tone="bg-go" />
      </div>

      <div className="mt-10 grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          {urgent.length > 0 && (
            <section>
              <SectionHead title="Due today or overdue" count={urgent.length} tone="bg-stop" />
              <div className="overflow-hidden rounded-3xl border border-stop/30 bg-card">
                {urgent.map((a) => (
                  <AssetRow key={a.id} asset={a} action={a.status === 'changes' ? fixBtn(a) : undefined} />
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHead title="To do" count={todo.length} hint="content requests to make" tone="bg-violet" />
            {todo.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {todo.map((b) => (
                  <BriefCard key={b.id} brief={b} />
                ))}
              </div>
            ) : (
              <Empty>No requests assigned to you.</Empty>
            )}
          </section>

          <section>
            <SectionHead title="Changes requested" count={changes.length} hint="tick the fix list, then upload the next version" tone="bg-coral" />
            {changes.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {changes.map((a) => (
                  <AssetRow key={a.id} asset={a} action={fixBtn(a)} />
                ))}
              </div>
            ) : (
              <Empty>Nothing to fix right now.</Empty>
            )}
          </section>

          <section>
            <SectionHead title="Waiting on client" count={waiting.length} tone="bg-amber" />
            {waiting.length ? (
              <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
                {waiting.map((a) => (
                  <AssetCard key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing out with clients.</Empty>
            )}
          </section>

          <section>
            <SectionHead title="Done" count={done.length} hint="approved or rejected" tone="bg-go" />
            {done.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {done.slice(0, 8).map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing finished yet.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          {urgent.some(isOverdue) && (
            <div className="flex items-start gap-3 rounded-3xl bg-stop/10 p-4 text-sm text-stop">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <span className="font-semibold">You have overdue work.</span>
            </div>
          )}
          <Panel title="Latest from clients">
            <ul className="space-y-3">
              {clientNotes.map((c) => {
                const a = mineIds.get(c.assetId)!;
                return (
                  <li key={c.id}>
                    <Link href={`/a/${c.assetId}`} className="flex gap-2.5 rounded-2xl p-1 hover:bg-paper">
                      <Avatar name={personName(people, c.by)} color={personColor(people, c.by)} size={26} />
                      <span className="min-w-0 text-sm">
                        <span className="font-semibold">{personName(people, c.by)}</span>{' '}
                        <span className={c.isFix && !c.done ? 'text-coral' : 'text-mute'}>{c.isFix ? 'asked for a change' : 'commented'}</span>
                        <span className="block truncate text-ink-2">“{c.text}”</span>
                        <span className="block truncate text-xs text-mute">
                          {a.title} · {ago(c.at)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              {!clientNotes.length && (
                <li className="flex items-center gap-2 text-sm text-mute">
                  <MessageCircle className="size-4" /> No new client comments.
                </li>
              )}
            </ul>
          </Panel>
          <Panel title="What happened">
            <Feed assets={mine} />
          </Panel>
        </aside>
      </div>

      {uploadFor && <UploadDialog open onClose={() => setUploadFor(null)} assetId={uploadFor.id} />}
    </div>
  );
}
