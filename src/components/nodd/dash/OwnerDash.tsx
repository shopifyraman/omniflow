'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertTriangle, ArrowRight, ClipboardPlus, Plus, Sparkles, UserPlus } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { can, isTeamRole } from '@/lib/nodd/roles';
import { HEALTH, brandHealth, fmtDays, fmtNum, fmtPct, isDueToday, isFinished, isOverdue, summarize, workload } from '@/lib/nodd/stats';
import { useVisibleAssets } from '../AssetCard';
import { NewClientDialog } from '../Clients';
import { PageHead } from '../Shell';
import { Avatar, Btn } from '../ui';
import { AssetRow, BriefCard, BriefDialog, Empty, Feed, Kpi, Panel, SectionHead, greet } from './parts';

/** Home for the owner and managers: how the whole agency (or their clients) is doing. */
export function OwnerDash() {
  const { people, meId, brands, briefs, workspace } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const assets = useVisibleAssets();
  const [newClient, setNewClient] = useState(false);
  const [newBrief, setNewBrief] = useState(false);

  const s = summarize(assets);
  const attention = assets
    .filter((a) => isOverdue(a) || isDueToday(a))
    .sort((a, b) => a.due.localeCompare(b.due));
  const requests = briefs
    .filter((b) => b.status === 'open' || b.status === 'in_progress')
    .sort((a, b) => Number(!!a.assigneeId) - Number(!!b.assigneeId) || a.createdAt.localeCompare(b.createdAt));
  const activeBrands = brands.filter((b) => b.status !== 'archived');
  const team = people.filter((p) => isTeamRole(p.access) && p.access !== 'owner');
  const noClientsYet = me.access !== 'owner' && brands.length === 0;

  return (
    <div className="pb-16">
      <PageHead
        kicker={`${workspace?.name ?? 'Your team'} · ${me.access === 'owner' ? 'Owner' : 'Manager'}`}
        title={
          <>
            {greet()}, {me.name.split(' ')[0]}.
          </>
        }
        right={
          <div className="flex flex-wrap gap-2">
            <Btn variant="line" onClick={() => setNewBrief(true)} disabled={!activeBrands.length}>
              <ClipboardPlus className="size-4" /> New request
            </Btn>
            {can(me.access, 'manageBrands') && (
              <Btn variant="line" onClick={() => setNewClient(true)}>
                <Plus className="size-4" /> Client
              </Btn>
            )}
            <Link href="/team" className="inline-flex items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-sm font-semibold text-paper hover:bg-ink-2">
              <UserPlus className="size-4" /> Invite
            </Link>
          </div>
        }
      />

      {noClientsYet && (
        <div className="mx-6 mb-8 rounded-3xl border border-amber/40 bg-amber/10 px-5 py-4 text-sm md:mx-10">
          <span className="font-semibold">No clients assigned to you yet.</span> Add a client, or ask the owner to assign you one on the Team page.
        </div>
      )}

      <div className="space-y-3 px-6 md:px-10">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi n={s.thisMonth} label="new pieces this month" tone="bg-violet" />
          <Kpi n={s.waitingClient} label="waiting on client" tone="bg-amber" />
          <Kpi n={s.waitingTeam} label="waiting on team (changes)" tone="bg-coral" />
          <Kpi n={s.approvedThisMonth} label="approved this month" tone="bg-go" />
          <Kpi n={s.overdue} label="overdue" tone="bg-stop" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Kpi n={fmtDays(s.avgApprovalDays)} label="average time to approval" hint="From first upload to the client’s approval" />
          <Kpi n={fmtNum(s.avgRounds)} label="versions per approved piece" hint="Lower means fewer revision rounds" />
          <Kpi n={fmtPct(s.firstTimeRate)} label="approved on the first version" />
        </div>
      </div>

      <div className="mt-10 grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          <section>
            <SectionHead title="Needs attention" count={attention.length} hint="overdue or due today" tone="bg-stop" />
            {attention.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {attention.map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing overdue. Nice.</Empty>
            )}
          </section>

          <section>
            <SectionHead
              title="Content requests"
              count={requests.length}
              hint="from clients and the team; assign each one"
              tone="bg-violet"
            />
            {requests.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {requests.map((b) => (
                  <BriefCard key={b.id} brief={b} />
                ))}
              </div>
            ) : (
              <Empty>No open requests. Clients can ask for new content from their dashboard.</Empty>
            )}
          </section>

          <section>
            <SectionHead
              title="Clients"
              count={activeBrands.length}
              right={
                <Link href="/clients" className="inline-flex items-center gap-1 text-sm font-semibold text-violet hover:underline">
                  All clients <ArrowRight className="size-4" />
                </Link>
              }
            />
            <div className="overflow-x-auto rounded-3xl border border-line bg-card">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-mute">
                    <th className="px-4 py-2.5 font-semibold">Client</th>
                    <th className="px-2 py-2.5 font-semibold">Health</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Open</th>
                    <th className="px-2 py-2.5 text-right font-semibold">With client</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Approval time</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Rounds</th>
                  </tr>
                </thead>
                <tbody>
                  {activeBrands.map((b) => {
                    const mine = assets.filter((a) => a.brandId === b.id);
                    const bs = summarize(mine);
                    const h = HEALTH[brandHealth(b, assets)];
                    return (
                      <tr key={b.id} className="border-b border-line last:border-b-0 hover:bg-paper/60">
                        <td className="px-4 py-3">
                          <Link href={`/clients/${b.id}`} className="flex items-center gap-2 font-semibold hover:underline">
                            <span className="size-2.5 rounded-full" style={{ background: b.color }} /> {b.name}
                            {b.status === 'paused' && <span className="rounded-full bg-ink/8 px-1.5 text-[10px] text-mute">paused</span>}
                          </Link>
                        </td>
                        <td className="px-2 py-3">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${h.text}`}>
                            <span className={`size-2 rounded-full ${h.dot}`} /> {h.label}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right font-mono">{mine.filter((a) => !isFinished(a)).length}</td>
                        <td className="px-2 py-3 text-right font-mono">{bs.waitingClient}</td>
                        <td className="px-2 py-3 text-right font-mono">{fmtDays(bs.avgApprovalDays)}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmtNum(bs.avgRounds)}</td>
                      </tr>
                    );
                  })}
                  {!activeBrands.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-mute">
                        No clients yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <SectionHead
              title="Team workload"
              count={team.length}
              right={
                <Link href="/team" className="inline-flex items-center gap-1 text-sm font-semibold text-violet hover:underline">
                  Team <ArrowRight className="size-4" />
                </Link>
              }
            />
            <div className="overflow-x-auto rounded-3xl border border-line bg-card">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-mute">
                    <th className="px-4 py-2.5 font-semibold">Person</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Open</th>
                    <th className="px-2 py-2.5 text-right font-semibold">To fix</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Overdue</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Approved</th>
                    <th className="px-4 py-2.5 text-right font-semibold">First-try</th>
                  </tr>
                </thead>
                <tbody>
                  {team.map((p) => {
                    const w = workload(p, assets);
                    return (
                      <tr key={p.id} className="border-b border-line last:border-b-0 hover:bg-paper/60">
                        <td className="px-4 py-3">
                          <Link href={`/team/${p.id}`} className="flex items-center gap-2 font-semibold hover:underline">
                            <Avatar name={p.name} color={p.color} size={26} />
                            <span>
                              {p.name}
                              <span className="block text-xs font-normal text-mute">{p.title}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-2 py-3 text-right font-mono">{w.open}</td>
                        <td className={`px-2 py-3 text-right font-mono ${w.toFix ? 'font-bold text-coral' : ''}`}>{w.toFix}</td>
                        <td className={`px-2 py-3 text-right font-mono ${w.overdue ? 'font-bold text-stop' : ''}`}>{w.overdue}</td>
                        <td className="px-2 py-3 text-right font-mono">{w.approved}</td>
                        <td className="px-4 py-3 text-right font-mono">{fmtPct(w.firstTimeRate)}</td>
                      </tr>
                    );
                  })}
                  {!team.length && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-mute">
                        Invite managers and employees from the Team page.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="space-y-8">
          {s.overdue > 0 && (
            <div className="flex items-start gap-3 rounded-3xl bg-stop/10 p-4 text-sm text-stop">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <span>
                <span className="font-semibold">{s.overdue} piece{s.overdue > 1 ? 's are' : ' is'} overdue.</span> The team and managers get an
                alert by email.
              </span>
            </div>
          )}
          <Panel title="What happened">
            <Feed assets={assets} limit={18} />
          </Panel>
          <Link href="/guide" className="flex items-start gap-3 rounded-3xl bg-ink p-5 text-paper transition hover:bg-ink-2">
            <Sparkles className="mt-0.5 size-5 shrink-0 text-lime" />
            <span className="text-sm">
              <span className="block font-semibold">How Nodd works</span>
              <span className="text-paper/70">The flow from request to approval.</span>
            </span>
          </Link>
        </aside>
      </div>

      {newClient && <NewClientDialog onClose={() => setNewClient(false)} />}
      <BriefDialog open={newBrief} onClose={() => setNewBrief(false)} />
    </div>
  );
}
