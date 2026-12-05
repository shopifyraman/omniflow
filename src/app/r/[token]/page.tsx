'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { NoddLogo } from '@/components/nodd/Logo';
import { ReviewRoom } from '@/components/nodd/ReviewRoom';
import { Thumb } from '@/components/nodd/Media';
import { Btn, Splash, inputCls } from '@/components/nodd/ui';
import { useNodd } from '@/lib/nodd/store';

const KEY = 'nodd-guest-name';
const POLL_MS = 8000;

/** What the client opens from a shared link: no account, just a name. */
export default function ClientReviewPage() {
  const { token } = useParams<{ token: string }>();
  const { phase, assets, brands, guest, loadGuest } = useNodd();
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);

  // load once (remembering the name from an earlier visit), then keep fresh
  useEffect(() => {
    const saved = localStorage.getItem(KEY) ?? undefined;
    const load = () => loadGuest(token, saved).catch(() => setFailed(true));
    load();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') loadGuest(token).catch(() => {});
    }, POLL_MS);
    return () => clearInterval(t);
  }, [token, loadGuest]);

  if (failed) return <Notice title="Couldn’t open this review" text="Check your connection and refresh the page." />;
  if (phase === 'guest_missing') return <Notice title="This link doesn’t work" text="It may have been mistyped or switched off. Ask the team for a new link." />;
  if (phase !== 'guest') return <Splash />;

  const asset = assets[0];
  if (guest?.name) return <ReviewRoom assetId={asset.id} actor={`guest:${guest.name}`} guest />;

  const brand = brands.find((b) => b.id === asset.brandId);
  const v = asset.versions[asset.versions.length - 1];

  return (
    <div className="grain grid min-h-screen place-items-center bg-paper p-6">
      <form
        className="w-full max-w-md animate-rise rounded-[28px] border border-line bg-card p-7 shadow-card"
        onSubmit={(e) => {
          e.preventDefault();
          const name = draft.trim();
          if (!name) return;
          localStorage.setItem(KEY, name);
          useNodd.setState({ guest: { token, name } });
        }}
      >
        <NoddLogo size={28} />
        <Thumb src={v.src} kind={v.kind} className="mt-6 aspect-video rounded-2xl" />
        <p className="mt-4 text-xs font-semibold text-mute">
          {brand?.name} · V{v.n}
        </p>
        <h1 className="font-display text-2xl font-bold">{asset.title}</h1>
        <p className="mt-1 text-sm text-ink-2">is ready for your review. Tell us who you are so the team knows who said what.</p>
        <input className={`${inputCls} mt-5`} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Your name" maxLength={60} autoFocus />
        <Btn type="submit" variant="ink" className="mt-3 w-full py-3" disabled={!draft.trim()}>
          Start reviewing <ArrowRight className="size-4" />
        </Btn>
      </form>
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="grain grid min-h-screen place-items-center bg-paper p-6">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-card p-7 shadow-card">
        <NoddLogo size={28} />
        <h1 className="mt-6 font-display text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-mute">{text}</p>
      </div>
    </div>
  );
}
