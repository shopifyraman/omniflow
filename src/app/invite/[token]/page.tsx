'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, MailWarning, UsersRound } from 'lucide-react';
import { BrandLogo } from '@/components/nodd/Logo';
import { useSession } from '@/components/nodd/Shell';
import { Btn, Field, Splash, inputCls } from '@/components/nodd/ui';
import { AuthForm } from '@/components/nodd/Welcome';
import { useNodd } from '@/lib/nodd/store';

interface InviteInfo {
  valid: boolean;
  email?: string;
  name?: string;
  roleLabel?: string;
  role?: string;
  teamName?: string;
  invitedBy?: string;
  brands?: string[];
}

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const phase = useSession();
  const { email, signOut, refresh } = useNodd();
  const router = useRouter();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch(`/api/invite/${token}`)
      .then((r) => r.json())
      .then((d: InviteInfo) => {
        setInfo(d);
        setName(d.name ?? '');
      })
      .catch(() => setInfo({ valid: false }));
  }, [token]);

  if (!info || phase === 'loading') return <Splash />;

  const accept = async () => {
    setErr('');
    setBusy(true);
    try {
      const res = await fetch(`/api/invite/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not accept the invite.');
      await refresh();
      router.push('/');
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  const wrongEmail = !!email && !!info.email && email.toLowerCase() !== info.email;

  return (
    <div className="grain min-h-screen bg-paper">
      <div className="mx-auto max-w-md px-6 py-10">
        <BrandLogo size={30} />

        {!info.valid ? (
          <div className="mt-10 rounded-[28px] border border-line bg-card p-7 shadow-card">
            <MailWarning className="size-8 text-coral" />
            <h1 className="mt-3 font-display text-2xl font-bold">This invite doesn’t work</h1>
            <p className="mt-1 text-sm text-ink-2">It was already used, cancelled, or is older than 7 days. Ask the person who invited you for a new one.</p>
          </div>
        ) : (
          <>
            <div className="mt-10 rounded-[28px] bg-ink p-6 text-paper">
              <UsersRound className="size-6 text-lime" />
              <p className="mt-3 text-sm text-paper/70">{info.invitedBy} invited you to</p>
              <h1 className="font-display text-3xl font-extrabold">{info.teamName}</h1>
              <p className="mt-3 text-sm">
                as <span className="rounded-md bg-lime px-1.5 py-0.5 font-semibold text-ink">{info.roleLabel}</span>
                {info.brands?.length ? (
                  <>
                    {' '}
                    for <span className="font-semibold">{info.brands.join(', ')}</span>
                  </>
                ) : null}
              </p>
              <p className="mt-2 text-xs text-paper/60">Invite for {info.email}</p>
            </div>

            <div className="mt-5 rounded-[28px] border border-line bg-card p-6 shadow-card md:p-7">
              {phase === 'signed_out' ? (
                <AuthForm
                  initialEmail={info.email}
                  initialMode="up"
                  initialSide={info.role === 'client' || info.role === 'client_viewer' ? 'client' : 'team'}
                  next={`/invite/${token}`}
                />
              ) : wrongEmail ? (
                <div>
                  <h2 className="font-display text-xl font-bold">Wrong account</h2>
                  <p className="mt-1 text-sm text-ink-2">
                    You are signed in as <span className="font-semibold">{email}</span>, but this invite is for{' '}
                    <span className="font-semibold">{info.email}</span>.
                  </p>
                  <Btn variant="ink" className="mt-5 w-full" onClick={signOut}>
                    Sign out and switch account
                  </Btn>
                </div>
              ) : (
                <div className="space-y-4">
                  <h2 className="font-display text-xl font-bold">Join the team</h2>
                  <Field label="Your name" hint="This is how others see you on comments.">
                    <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                  </Field>
                  {err && <p className="text-sm font-medium text-stop">{err}</p>}
                  <Btn variant="lime" className="w-full" disabled={busy || !name.trim()} onClick={accept}>
                    {busy ? 'Joining…' : 'Accept invite'} <ArrowRight className="size-4" />
                  </Btn>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
