'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BrandLogo } from '@/components/nodd/Logo';
import { useSession } from '@/components/nodd/Shell';
import { AuthForm, Welcome } from '@/components/nodd/Welcome';
import { Splash } from '@/components/nodd/ui';

/**
 * A review link from the agency. It only opens after login: signed out shows the Client login,
 * then the link goes to the piece if this account can see that client.
 */
export default function ReviewLinkPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const phase = useSession();
  const [state, setState] = useState<'checking' | 'missing' | 'error'>('checking');

  useEffect(() => {
    if (phase !== 'ready') return;
    let alive = true;
    fetch(`/api/share/${token}`)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d.found && d.assetId) router.replace(`/a/${d.assetId}`);
        else setState('missing');
      })
      .catch(() => alive && setState('error'));
    return () => {
      alive = false;
    };
  }, [phase, token, router]);

  if (phase === 'loading') return <Splash />;
  if (phase === 'no_team') return <Welcome />;
  if (phase !== 'ready')
    return (
      <div className="grain grid min-h-screen place-items-center bg-paper p-6">
        <div className="w-full max-w-md animate-rise rounded-[28px] border border-line bg-card p-7 shadow-card">
          <BrandLogo size={28} />
          <p className="mt-5 rounded-2xl bg-lime/30 px-4 py-3 text-sm">You’ve been sent work to review. Sign in to open it.</p>
          <div className="mt-5">
            <AuthForm initialSide="client" next={`/r/${token}`} />
          </div>
        </div>
      </div>
    );
  if (state === 'checking') return <Splash />;
  return (
    <div className="grain grid min-h-screen place-items-center bg-paper p-6">
      <div className="w-full max-w-md rounded-[28px] border border-line bg-card p-7 text-center shadow-card">
        <h1 className="font-display text-2xl font-bold">{state === 'error' ? 'Couldn’t open this review' : 'This link isn’t for your account'}</h1>
        <p className="mt-2 text-sm text-mute">
          {state === 'error'
            ? 'Check your connection and refresh the page.'
            : 'It may be switched off, or it belongs to a client you don’t have access to. Ask the agency to invite this email.'}
        </p>
        <Link href="/" className="mt-5 inline-block rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper">
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
