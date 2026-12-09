'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { personName, useNodd } from '@/lib/nodd/store';
import { can } from '@/lib/nodd/roles';
import { HEALTH, brandHealth, isFinished } from '@/lib/nodd/stats';
import { CHANNELS, type Brand, type BrandStatus } from '@/lib/nodd/types';
import { useVisibleAssets } from './AssetCard';
import { PageHead } from './Shell';
import { Btn, Field, Modal, inputCls } from './ui';

export const BRAND_STATUS: Record<BrandStatus, { label: string; chip: string }> = {
  active: { label: 'Active', chip: 'bg-go/15 text-go' },
  paused: { label: 'Paused', chip: 'bg-amber/15 text-[#8a5a00]' },
  archived: { label: 'Archived', chip: 'bg-ink/8 text-mute' },
};

export function Clients() {
  const { brands, people, meId } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const assets = useVisibleAssets();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<BrandStatus | 'all'>('active');
  const [adding, setAdding] = useState(false);

  const list = brands.filter(
    (b) =>
      (status === 'all' || b.status === status) &&
      (!q || [b.name, b.contactName, b.contactEmail, b.tagline].join(' ').toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="pb-16">
      <PageHead
        kicker="Everyone you make content for"
        title="Clients"
        right={
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
              <Search className="size-4 text-mute" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="w-40 bg-transparent text-sm outline-none" />
            </label>
            <div className="flex rounded-xl border border-line bg-card p-1 text-sm">
              {(['active', 'paused', 'archived', 'all'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`rounded-lg px-3 py-1 font-semibold capitalize transition ${status === s ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            {can(me.access, 'manageBrands') && (
              <Btn variant="lime" onClick={() => setAdding(true)}>
                <Plus className="size-4" /> Add client
              </Btn>
            )}
          </div>
        }
      />

      <div className="px-6 md:px-10">
        <div className="overflow-x-auto rounded-3xl border border-line bg-card">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-mute">
                <th className="px-4 py-3 font-semibold">Client</th>
                <th className="px-2 py-3 font-semibold">Contact</th>
                <th className="px-2 py-3 font-semibold">Platforms</th>
                <th className="px-2 py-3 font-semibold">Manager</th>
                <th className="px-2 py-3 text-right font-semibold">Open</th>
                <th className="px-2 py-3 font-semibold">Health</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((b) => {
                const mine = assets.filter((a) => a.brandId === b.id);
                const h = HEALTH[brandHealth(b, assets)];
                const st = BRAND_STATUS[b.status];
                return (
                  <tr key={b.id} className="border-b border-line last:border-b-0 hover:bg-paper/60">
                    <td className="px-4 py-3">
                      <Link href={`/clients/${b.id}`} className="flex items-center gap-2.5 hover:underline">
                        <span className="grid size-9 shrink-0 place-items-center rounded-xl font-display font-bold text-white" style={{ background: b.color }}>
                          {b.name[0]?.toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-semibold">{b.name}</span>
                          <span className="block text-xs text-mute">{b.tagline}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-2 py-3 text-xs">
                      <span className="block font-semibold text-ink-2">{b.contactName || '—'}</span>
                      <span className="block text-mute">{b.contactEmail}</span>
                      <span className="block text-mute">{b.phone}</span>
                    </td>
                    <td className="px-2 py-3 text-xs text-mute">{b.platforms.join(', ') || '—'}</td>
                    <td className="px-2 py-3 text-xs">{b.managerId ? personName(people, b.managerId) : '—'}</td>
                    <td className="px-2 py-3 text-right font-mono">{mine.filter((a) => !isFinished(a)).length}</td>
                    <td className="px-2 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${h.text}`}>
                        <span className={`size-2 rounded-full ${h.dot}`} /> {h.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${st.chip}`}>{st.label}</span>
                    </td>
                  </tr>
                );
              })}
              {!list.length && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-mute">
                    {brands.length ? 'No clients match.' : 'No clients yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {adding && <NewClientDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

export function NewClientDialog({ onClose }: { onClose: () => void }) {
  const { addBrand } = useNodd();
  const router = useRouter();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setErr('');
    try {
      const id = await addBrand(name.trim(), tagline.trim(), { contactName, contactEmail, phone });
      onClose();
      router.push(`/clients/${id}`);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Add a client">
      <form className="space-y-4" onSubmit={submit}>
        <Field label="Brand name">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
        </Field>
        <Field label="One-line description">
          <input className={inputCls} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Bakery · 3 outlets" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact person">
            <input className={inputCls} value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91…" />
          </Field>
        </div>
        <Field label="Contact email" hint="To give them a login, invite them from the client page after this.">
          <input type="email" className={inputCls} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
        </Field>
        {err && <p className="text-sm font-medium text-stop">{err}</p>}
        <div className="flex justify-end gap-2">
          <Btn type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="lime" disabled={busy}>
            {busy ? 'Adding…' : 'Add client'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

const COLORS = ['#7C3AED', '#059669', '#D97706', '#0891B2', '#BE123C', '#4F46E5', '#C2410C', '#2563EB', '#14130F', '#DB2777'];

/** Edit a client. `clientMode` = the client editing their own contacts and brand kit. */
export function EditClientDialog({ brand, clientMode = false, onClose }: { brand: Brand; clientMode?: boolean; onClose: () => void }) {
  const { updateBrand, deleteBrand, people, meId, assets } = useNodd();
  const router = useRouter();
  const hasWork = assets.some((a) => a.brandId === brand.id);
  const me = people.find((p) => p.id === meId);
  const [f, setF] = useState({
    name: brand.name,
    tagline: brand.tagline,
    contactName: brand.contactName,
    contactEmail: brand.contactEmail,
    phone: brand.phone,
    website: brand.website,
    socials: brand.socials,
    guidelines: brand.guidelines,
    notes: brand.notes,
    color: brand.color,
    status: brand.status,
    managerId: brand.managerId,
    platforms: brand.platforms,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const managers = people.filter((p) => p.access === 'manager' || p.access === 'owner');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const { contactName, contactEmail, phone, website, socials, guidelines } = f;
      const payload: Partial<Brand> = clientMode ? { contactName, contactEmail, phone, website, socials, guidelines } : { ...f };
      if (!clientMode && me?.access !== 'owner') delete payload.managerId;
      await updateBrand(brand.id, payload);
      onClose();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={clientMode ? 'Your brand kit' : `Edit ${brand.name}`} width="max-w-2xl">
      <form className="space-y-4" onSubmit={save}>
        {!clientMode && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand name">
              <input className={inputCls} value={f.name} onChange={set('name')} required />
            </Field>
            <Field label="One-line description">
              <input className={inputCls} value={f.tagline} onChange={set('tagline')} />
            </Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Contact person">
            <input className={inputCls} value={f.contactName} onChange={set('contactName')} />
          </Field>
          <Field label="Email">
            <input type="email" className={inputCls} value={f.contactEmail} onChange={set('contactEmail')} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={f.phone} onChange={set('phone')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Website">
            <input className={inputCls} value={f.website} onChange={set('website')} placeholder="https://" />
          </Field>
          <Field label="Social handles">
            <input className={inputCls} value={f.socials} onChange={set('socials')} placeholder="@brand on Instagram, /brand on YouTube" />
          </Field>
        </div>
        <Field label="Brand kit" hint="Fonts, colour codes, logo rules, tone of voice, do’s and don’ts.">
          <textarea className={inputCls} rows={4} value={f.guidelines} onChange={set('guidelines')} placeholder={'Font: Poppins\nColours: #1B4D3E, #F2C14E\nNever stretch the logo'} />
        </Field>

        {!clientMode && (
          <>
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-2">Platforms</span>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((c) => {
                  const on = f.platforms.includes(c);
                  return (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setF({ ...f, platforms: on ? f.platforms.filter((x) => x !== c) : [...f.platforms, c] })}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${on ? 'border-ink bg-ink text-paper' : 'border-line hover:border-ink/30'}`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Status">
                <select className={inputCls} value={f.status} onChange={set('status')}>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="archived">Archived</option>
                </select>
              </Field>
              {me?.access === 'owner' && (
                <Field label="Manager">
                  <select className={inputCls} value={f.managerId} onChange={set('managerId')}>
                    <option value="">No manager</option>
                    {managers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-ink-2">Colour</span>
                <div className="flex flex-wrap gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setF({ ...f, color: c })}
                      className={`size-6 rounded-full ${f.color.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-ink ring-offset-2' : ''}`}
                      style={{ background: c }}
                      aria-label={`Colour ${c}`}
                    />
                  ))}
                </div>
              </div>
            </div>
            <Field label="Internal notes" hint="Only your team sees this. Contract dates, billing, preferences…">
              <textarea className={inputCls} rows={3} value={f.notes} onChange={set('notes')} />
            </Field>
          </>
        )}

        {err && <p className="text-sm font-medium text-stop">{err}</p>}
        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          {!clientMode && me?.access === 'owner' && (
            <button
              type="button"
              className="mr-auto text-xs font-semibold text-stop hover:underline"
              title={hasWork ? 'Clients with posts can only be archived' : 'Delete this client'}
              onClick={async () => {
                if (hasWork) {
                  setErr('This client has posts. Set Status to Archived instead, so the history is kept.');
                  return;
                }
                if (!confirm(`Delete ${brand.name}? This cannot be undone.`)) return;
                try {
                  await deleteBrand(brand.id);
                  onClose();
                  router.push('/clients');
                } catch (x) {
                  setErr((x as Error).message);
                }
              }}
            >
              Delete client
            </button>
          )}
          <Btn type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="ink" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
