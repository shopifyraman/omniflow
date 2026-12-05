'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import type { Status } from '@/lib/nodd/types';
import { AssetCard, useVisibleAssets } from './AssetCard';
import { PageHead } from './Shell';
import { STATUS_META } from './ui';

const COLS: Status[] = ['in_review', 'changes', 'approved', 'rejected'];

export function Board() {
  const { brands, people, meId } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const all = useVisibleAssets();
  const [brand, setBrand] = useState('all');
  const [q, setQ] = useState('');

  const list = all.filter(
    (a) => (brand === 'all' || a.brandId === brand) && (!q || a.title.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <div className="pb-16">
      <PageHead
        kicker="Every piece, every stage"
        title="Board"
        right={
          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2">
              <Search className="size-4 text-mute" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles" className="w-40 bg-transparent text-sm outline-none" />
            </label>
            {me.role === 'team' && (
              <div className="flex rounded-xl border border-line bg-card p-1 text-sm">
                {[{ id: 'all', name: 'All' }, ...brands].map((b) => (
                  <button
                    key={b.id}
                    onClick={() => setBrand(b.id)}
                    className={`rounded-lg px-3 py-1 font-semibold transition ${brand === b.id ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        }
      />
      <div className="grid gap-5 px-6 md:px-10 lg:grid-cols-2 2xl:grid-cols-4">
        {COLS.map((s) => {
          const items = list.filter((a) => a.status === s);
          const m = STATUS_META[s];
          return (
            <section key={s} className="rounded-3xl bg-ink/[0.035] p-3">
              <div className="flex items-center gap-2 px-2 pt-1 pb-3">
                <span className={`size-2.5 rounded-full ${m.dot}`} />
                <h2 className="font-display font-bold">{m.label}</h2>
                <span className="ml-auto font-mono text-xs text-mute">{items.length}</span>
              </div>
              <div className="space-y-3">
                {items.map((a) => (
                  <AssetCard key={a.id} asset={a} compact />
                ))}
                {!items.length && <p className="px-2 py-6 text-center text-sm text-mute">Empty</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
