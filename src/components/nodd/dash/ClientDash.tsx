'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ClipboardPlus, Eye, Globe, Mail, Pencil, Phone, UserPlus } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { isTeamRole } from '@/lib/nodd/roles';
import { AssetCard, useVisibleAssets } from '../AssetCard';
import { EditClientDialog } from '../Clients';
import { PageHead } from '../Shell';
import { Avatar, Btn } from '../ui';
import { AssetRow, BriefCard, BriefDialog, Empty, Feed, MonthCalendar, Panel, SectionHead, greet } from './parts';

/** Home for clients (and client viewers): what needs my review first, then everything else. */
export function ClientDash() {
  const { people, meId, brands, briefs } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const assets = useVisibleAssets();
  const canDecide = me.access === 'client';
  const brand = brands[0];
  const [ask, setAsk] = useState(false);
  const [editKit, setEditKit] = useState(false);

  const review = assets.filter((a) => a.status === 'in_review');
  const fixing = assets.filter((a) => a.status === 'changes');
  const approved = assets.filter((a) => a.status === 'approved');
  const rejected = assets.filter((a) => a.status === 'rejected');
  const myRequests = briefs.filter((b) => b.status !== 'cancelled').slice(0, 8);
  const manager = people.find((p) => p.id === brand?.managerId);
  const team = people.filter((p) => isTeamRole(p.access) && brand && (p.access === 'owner' || p.brandIds.includes(brand.id)));

  return (
    <div className="pb-16">
      <PageHead
        kicker={brands.map((b) => b.name).join(' · ') || 'Your brand'}
        title={
          <>
            {greet()}, {me.name.split(' ')[0]}.
          </>
        }
        right={
          canDecide && (
            <Btn variant="lime" onClick={() => setAsk(true)} disabled={!brand}>
              <ClipboardPlus className="size-4" /> Request new content
            </Btn>
          )
        }
      />

      <div className="grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          {/* the one thing that matters most */}
          <section className="rounded-[28px] bg-ink p-5 text-paper md:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="grid size-10 place-items-center rounded-2xl bg-lime font-display text-xl font-extrabold text-ink">{review.length}</span>
              <div>
                <h2 className="font-display text-2xl font-bold">{canDecide ? 'Needs your review' : 'Ready to look at'}</h2>
                <p className="text-sm text-paper/60">
                  {canDecide
                    ? 'Open each one, pin what to change, then approve or send it back.'
                    : 'You can watch and comment. Your colleague with approval rights gives the final approval.'}
                </p>
              </div>
            </div>
            {review.length ? (
              <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {review.map((a) => (
                  <AssetCard key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-2xl bg-white/6 px-4 py-5 text-sm text-paper/70">
                <Eye className="size-4" /> You’re all caught up. New work will show up here.
              </p>
            )}
          </section>

          <MonthCalendar assets={assets} />

          <section>
            <SectionHead title="Being fixed by the team" count={fixing.length} hint="the next version will land in your review list" tone="bg-coral" />
            {fixing.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {fixing.map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing being fixed right now.</Empty>
            )}
          </section>

          <section>
            <SectionHead title="Approved" count={approved.length} tone="bg-go" />
            {approved.length ? (
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {approved.map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing approved yet.</Empty>
            )}
          </section>

          {rejected.length > 0 && (
            <section>
              <SectionHead title="Rejected" count={rejected.length} tone="bg-stop" />
              <div className="overflow-hidden rounded-3xl border border-line bg-card">
                {rejected.map((a) => (
                  <AssetRow key={a.id} asset={a} />
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHead
              title="Your requests"
              count={myRequests.length}
              right={
                canDecide && (
                  <Btn variant="line" className="py-1.5 text-xs" onClick={() => setAsk(true)} disabled={!brand}>
                    <ClipboardPlus className="size-3.5" /> New request
                  </Btn>
                )
              }
            />
            {myRequests.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {myRequests.map((b) => (
                  <BriefCard key={b.id} brief={b} />
                ))}
              </div>
            ) : (
              <Empty>Need a new post, reel or banner? Send a request and the team picks it up.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          {brand && (
            <Panel
              title="Brand kit"
              right={
                canDecide && (
                  <button onClick={() => setEditKit(true)} className="rounded-lg p-1.5 text-mute hover:bg-ink/5 hover:text-ink" aria-label="Edit brand kit">
                    <Pencil className="size-4" />
                  </button>
                )
              }
            >
              <div className="mb-3 flex items-center gap-2">
                <span className="size-6 rounded-lg" style={{ background: brand.color }} />
                <span className="font-semibold">{brand.name}</span>
              </div>
              {brand.guidelines ? (
                <p className="text-sm whitespace-pre-line text-ink-2">{brand.guidelines}</p>
              ) : (
                <p className="text-sm text-mute">Add your fonts, colours and do’s & don’ts so every piece is on-brand.</p>
              )}
              <ul className="mt-3 space-y-1.5 text-sm text-ink-2">
                {brand.contactEmail && (
                  <li className="flex items-center gap-2">
                    <Mail className="size-3.5 text-mute" /> {brand.contactEmail}
                  </li>
                )}
                {brand.phone && (
                  <li className="flex items-center gap-2">
                    <Phone className="size-3.5 text-mute" /> {brand.phone}
                  </li>
                )}
                {brand.website && (
                  <li className="flex items-center gap-2">
                    <Globe className="size-3.5 text-mute" /> {brand.website}
                  </li>
                )}
              </ul>
            </Panel>
          )}

          <Panel title="Your team at the agency">
            <ul className="space-y-2.5">
              {team.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={p.name} color={p.color} size={28} />
                  <span>
                    <span className="font-semibold">{p.name}</span>
                    <span className="block text-xs text-mute">{p.id === manager?.id ? 'Your manager' : p.title}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Panel>

          {canDecide && (
            <Link href="/team" className="flex items-start gap-3 rounded-3xl border border-line bg-card p-5 hover:border-ink/30">
              <UserPlus className="mt-0.5 size-5 shrink-0 text-violet" />
              <span className="text-sm">
                <span className="block font-semibold">Invite a colleague</span>
                <span className="text-mute">Add someone to approve with you, or just to view and comment.</span>
              </span>
            </Link>
          )}

          <Panel title="What happened">
            <Feed assets={assets} />
          </Panel>
        </aside>
      </div>

      {brand && <BriefDialog open={ask} onClose={() => setAsk(false)} brandId={brands.length === 1 ? brand.id : undefined} />}
      {editKit && brand && <EditClientDialog brand={brand} clientMode onClose={() => setEditKit(false)} />}
    </div>
  );
}
