'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ClipboardPlus, Globe, Lock, Mail, Pencil, Phone, AtSign, UserPlus } from 'lucide-react';
import { ago, personColor, personName, useNodd } from '@/lib/nodd/store';
import { ROLE_LABEL, can, isClientRole, isTeamRole } from '@/lib/nodd/roles';
import { HEALTH, brandHealth, fmtDays, fmtNum, fmtPct, summarize } from '@/lib/nodd/stats';
import { AssetCard, useVisibleAssets } from './AssetCard';
import { BRAND_STATUS, EditClientDialog } from './Clients';
import { BriefCard, BriefDialog, Empty, Kpi, Panel, SectionHead } from './dash/parts';
import { Avatar, Btn, STATUS_META } from './ui';

export function ClientProfile({ id }: { id: string }) {
  const { brands, people, meId, briefs, events } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const all = useVisibleAssets();
  const brand = brands.find((b) => b.id === id);
  const [edit, setEdit] = useState(false);
  const [ask, setAsk] = useState(false);
  const [tab, setTab] = useState<'all' | 'in_review' | 'changes' | 'approved' | 'rejected'>('all');

  if (!brand) {
    return (
      <div className="px-6 py-16 md:px-10">
        <p className="font-display text-2xl font-bold">Client not found</p>
        <p className="mt-1 text-sm text-mute">It may not be assigned to you.</p>
        <Link href="/clients" className="mt-4 inline-block font-semibold text-violet hover:underline">
          ← All clients
        </Link>
      </div>
    );
  }

  const assets = all.filter((a) => a.brandId === brand.id);
  const s = summarize(assets);
  const h = HEALTH[brandHealth(brand, all)];
  const st = BRAND_STATUS[brand.status];
  const clientPeople = people.filter((p) => isClientRole(p.access) && p.brandIds.includes(brand.id));
  const teamPeople = people.filter((p) => isTeamRole(p.access) && (p.access === 'owner' || p.brandIds.includes(brand.id)));
  const openBriefs = briefs.filter((b) => b.brandId === brand.id && (b.status === 'open' || b.status === 'in_progress'));
  const ids = new Set(assets.map((a) => a.id));
  const history = events.filter((e) => ids.has(e.assetId) && ['approved', 'changes', 'rejected'].includes(e.kind)).slice(0, 20);
  const shown = tab === 'all' ? assets : assets.filter((a) => a.status === tab);
  const canEdit = can(me.access, 'manageBrands');

  return (
    <div className="pb-16">
      <header className="px-6 pt-8 pb-6 md:px-10">
        <Link href="/clients" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-mute hover:text-ink">
          <ArrowLeft className="size-4" /> Clients
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-16 place-items-center rounded-3xl font-display text-3xl font-extrabold text-white" style={{ background: brand.color }}>
            {brand.name[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">{brand.name}</h1>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st.chip}`}>{st.label}</span>
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${h.text}`}>
                <span className={`size-2 rounded-full ${h.dot}`} /> {h.label}
              </span>
            </div>
            <p className="text-sm text-mute">
              {brand.tagline || 'No description'} · client since {new Date(brand.createdAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            {(canEdit || me.access === 'client') && (
              <Btn variant="line" onClick={() => setAsk(true)}>
                <ClipboardPlus className="size-4" /> New request
              </Btn>
            )}
            {can(me.access, 'invite') && (
              <Link href="/team" className="inline-flex items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-sm font-semibold hover:border-ink/30">
                <UserPlus className="size-4" /> Invite client user
              </Link>
            )}
            {canEdit && (
              <Btn variant="ink" onClick={() => setEdit(true)}>
                <Pencil className="size-4" /> Edit
              </Btn>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 px-6 md:grid-cols-5 md:px-10">
        <Kpi n={assets.length} label="pieces in total" tone="bg-violet" />
        <Kpi n={s.waitingClient} label="waiting on client" tone="bg-amber" />
        <Kpi n={fmtDays(s.avgApprovalDays)} label="average approval time" />
        <Kpi n={fmtNum(s.avgRounds)} label="versions per approval" />
        <Kpi n={fmtPct(s.firstTimeRate)} label="approved first time" />
      </div>

      <div className="mt-10 grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          {openBriefs.length > 0 && (
            <section>
              <SectionHead title="Open requests" count={openBriefs.length} tone="bg-violet" />
              <div className="grid gap-4 lg:grid-cols-2">
                {openBriefs.map((b) => (
                  <BriefCard key={b.id} brief={b} />
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionHead
              title="Posts"
              count={shown.length}
              right={
                <div className="flex flex-wrap rounded-xl border border-line bg-card p-1 text-xs">
                  {(['all', 'in_review', 'changes', 'approved', 'rejected'] as const).map((k) => (
                    <button
                      key={k}
                      onClick={() => setTab(k)}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition ${tab === k ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
                    >
                      {k === 'all' ? 'All' : STATUS_META[k].label}
                    </button>
                  ))}
                </div>
              }
            />
            {shown.length ? (
              <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
                {shown.map((a) => (
                  <AssetCard key={a.id} asset={a} />
                ))}
              </div>
            ) : (
              <Empty>Nothing here.</Empty>
            )}
          </section>

          <section>
            <SectionHead title="Approval history" count={history.length} hint="every decision, who made it and why" />
            {history.length ? (
              <ol className="overflow-hidden rounded-3xl border border-line bg-card">
                {history.map((e) => {
                  const a = assets.find((x) => x.id === e.assetId);
                  const tone = e.kind === 'approved' ? 'bg-go' : e.kind === 'changes' ? 'bg-coral' : 'bg-stop';
                  return (
                    <li key={e.id} className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
                      <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${tone}`} />
                      <div className="min-w-0 flex-1 text-sm">
                        <p>
                          <span className="font-semibold">{personName(people, e.by)}</span> {e.text}
                        </p>
                        <Link href={`/a/${e.assetId}`} className="text-xs text-mute hover:text-ink hover:underline">
                          {a?.title} · {ago(e.at)}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty>No decisions yet.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          <Panel title="Contact">
            <ul className="space-y-2 text-sm">
              <li className="font-semibold">{brand.contactName || <span className="font-normal text-mute">No contact person yet</span>}</li>
              {brand.contactEmail && (
                <li className="flex items-center gap-2 text-ink-2">
                  <Mail className="size-3.5 text-mute" />
                  <a href={`mailto:${brand.contactEmail}`} className="hover:underline">
                    {brand.contactEmail}
                  </a>
                </li>
              )}
              {brand.phone && (
                <li className="flex items-center gap-2 text-ink-2">
                  <Phone className="size-3.5 text-mute" />
                  <a href={`tel:${brand.phone}`} className="hover:underline">
                    {brand.phone}
                  </a>
                </li>
              )}
              {brand.website && (
                <li className="flex items-center gap-2 text-ink-2">
                  <Globe className="size-3.5 text-mute" /> {brand.website}
                </li>
              )}
              {brand.socials && (
                <li className="flex items-center gap-2 text-ink-2">
                  <AtSign className="size-3.5 text-mute" /> {brand.socials}
                </li>
              )}
              {brand.platforms.length > 0 && <li className="text-xs text-mute">Posts on {brand.platforms.join(', ')}</li>}
            </ul>
          </Panel>

          <Panel title="Brand kit">
            {brand.guidelines ? (
              <p className="text-sm whitespace-pre-line text-ink-2">{brand.guidelines}</p>
            ) : (
              <p className="text-sm text-mute">No brand kit yet. Add fonts, colours and do’s & don’ts with Edit.</p>
            )}
          </Panel>

          {brand.notes && (
            <Panel
              title="Internal notes"
              right={
                <span className="inline-flex items-center gap-1 text-xs text-mute">
                  <Lock className="size-3" /> team only
                </span>
              }
            >
              <p className="text-sm whitespace-pre-line text-ink-2">{brand.notes}</p>
            </Panel>
          )}

          <Panel title="People">
            <p className="mb-2 text-xs font-semibold text-mute">Client side</p>
            <ul className="mb-4 space-y-2">
              {clientPeople.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={p.name} color={p.color} size={26} />
                  <span className="font-semibold">{p.name}</span>
                  <span className="ml-auto text-xs text-mute">{ROLE_LABEL[p.access]}</span>
                </li>
              ))}
              {!clientPeople.length && <li className="text-sm text-mute">Nobody has a login yet.</li>}
            </ul>
            <p className="mb-2 text-xs font-semibold text-mute">Your team</p>
            <ul className="space-y-2">
              {teamPeople.map((p) => (
                <li key={p.id}>
                  <Link href={`/team/${p.id}`} className="flex items-center gap-2.5 text-sm hover:underline">
                    <Avatar name={p.name} color={personColor(people, p.id)} size={26} />
                    <span className="font-semibold">{p.name}</span>
                    <span className="ml-auto text-xs text-mute">{p.id === brand.managerId ? 'Manager' : ROLE_LABEL[p.access]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </div>

      {edit && <EditClientDialog brand={brand} onClose={() => setEdit(false)} />}
      <BriefDialog open={ask} onClose={() => setAsk(false)} brandId={brand.id} />
    </div>
  );
}
