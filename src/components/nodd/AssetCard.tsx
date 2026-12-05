'use client';

import Link from 'next/link';
import { Layers, MessageCircle, Timer } from 'lucide-react';
import { dueLabel, useNodd } from '@/lib/nodd/store';
import type { Asset } from '@/lib/nodd/types';
import { Thumb } from './Media';
import { StatusPill } from './ui';

/** Assets this person may see: team sees all, a client sees only their brand. */
export function useVisibleAssets() {
  const { assets, people, meId } = useNodd();
  const me = people.find((p) => p.id === meId);
  if (!me) return [];
  return me.role === 'team' ? assets : assets.filter((a) => a.brandId === me.clientId);
}

export function AssetCard({ asset, compact = false }: { asset: Asset; compact?: boolean }) {
  const { brands, comments } = useNodd();
  const brand = brands.find((b) => b.id === asset.brandId);
  const v = asset.versions[asset.versions.length - 1];
  const vComments = comments.filter((c) => c.versionId === v.id && !c.parentId);
  const fixes = vComments.filter((c) => c.isFix);
  const open = fixes.filter((c) => !c.done).length;
  const due = dueLabel(asset.due);
  const finished = asset.status === 'approved' || asset.status === 'rejected';

  return (
    <Link
      href={`/a/${asset.id}`}
      className="group block overflow-hidden rounded-3xl border border-line bg-card shadow-card transition hover:-translate-y-0.5 hover:border-ink/25"
    >
      <div className="relative">
        <Thumb src={v.src} kind={v.kind} className={compact ? 'aspect-[16/10]' : 'aspect-[4/3]'} />
        <span className="absolute top-3 left-3">
          <StatusPill status={asset.status} />
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-ink/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur">
          V{v.n}
        </span>
      </div>
      <div className="p-4">
        <div className="mb-1 flex items-center gap-1.5 text-xs text-mute">
          <span className="size-2 rounded-full" style={{ background: brand?.color }} />
          <span className="truncate font-medium">{brand?.name}</span>
          <span>·</span>
          <span>
            {asset.format} · {asset.channel}
          </span>
        </div>
        <h3 className="line-clamp-2 font-display text-[17px] leading-snug font-bold group-hover:underline">{asset.title}</h3>
        <div className="mt-3 flex items-center gap-3 text-xs text-mute">
          <span className="inline-flex items-center gap-1">
            <MessageCircle className="size-3.5" /> {vComments.length}
          </span>
          {fixes.length > 0 && (
            <span className={`inline-flex items-center gap-1 ${open ? 'font-semibold text-coral' : 'text-go'}`}>
              <Layers className="size-3.5" /> {fixes.length - open}/{fixes.length} fixed
            </span>
          )}
          {!finished && (
            <span className={`ml-auto inline-flex items-center gap-1 ${due.late ? 'font-semibold text-stop' : ''}`}>
              <Timer className="size-3.5" /> {due.text}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
