'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Clock, Layers, MailCheck, MapPin, MessageCircle, ShieldCheck, UsersRound } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { NoddLogo } from './Logo';
import { Btn, Field, inputCls } from './ui';

const POINTS = [
  { icon: MapPin, title: 'Pin feedback on the frame', text: 'Client clicks the exact spot. No more “top-left wala text”.' },
  { icon: Clock, title: 'Time-coded video notes', text: 'Every note on a video jumps to its second.' },
  { icon: Layers, title: 'V1 → V2 → V3, side by side', text: 'Compare versions with a swipe. History is never lost.' },
  { icon: ShieldCheck, title: 'One clear nod', text: 'Approve, ask for changes or reject — logged with name and time.' },
];

/** Landing + sign in / sign up, then create or join a team. */
export function Welcome() {
  const phase = useNodd((s) => s.phase);

  return (
    <div className="grain min-h-screen bg-paper">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-10 lg:grid-cols-[1.15fr_1fr] lg:py-16">
        <section className="animate-rise">
          <NoddLogo size={34} />
          <h1 className="mt-10 font-display text-5xl leading-[0.95] font-extrabold tracking-tight md:text-7xl">
            Get the client’s
            <span className="relative mx-3 inline-block">
              <span className="absolute inset-x-[-6px] bottom-1 top-[45%] -rotate-1 rounded-md bg-lime" />
              <span className="relative">nod</span>
            </span>
            <br />
            without the group-chat chaos.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-2">
            Share a video or design, let the client mark exactly what to change, fix it, upload the next version, and get a
            clear approval — all in one place.
          </p>

          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-line bg-card/70 p-4">
                <Icon className="mb-2 size-5 text-violet" />
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-mute">{text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-3 rounded-2xl bg-ink p-4 text-paper">
            <MessageCircle className="size-5 shrink-0 text-coral" />
            <p className="text-sm">
              <span className="font-semibold">Before:</span> 40 messages, 6 screenshots, “final_final_v3.mp4”.{' '}
              <span className="font-semibold text-lime">After:</span> one link, one fix list, one nod.
            </p>
          </div>
        </section>

        <section className="animate-rise self-start rounded-[28px] border border-line bg-card p-6 shadow-card [animation-delay:120ms] md:p-8">
          {phase === 'no_team' ? <TeamSetup /> : <AuthForm />}
          <Link href="/guide" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline">
            <BookOpen className="size-4" /> How Nodd works
          </Link>
        </section>
      </div>
    </div>
  );
}

/** Sign in / sign up / forgot. On the invite page it starts with the invited email and returns there after Google. */
export function AuthForm({ initialEmail = '', initialMode = 'in', next }: { initialEmail?: string; initialMode?: 'in' | 'up'; next?: string } = {}) {
  const { signIn, signUp } = useNodd();
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);

  // errors sent back from the Google sign-in redirect (?auth_error=...)
  useEffect(() => {
    const url = new URL(window.location.href);
    const msg = url.searchParams.get('auth_error');
    if (!msg) return;
    setErr(msg); // eslint-disable-line react-hooks/set-state-in-effect -- one-time read of the URL
    url.searchParams.delete('auth_error');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const res = await fetch('/api/auth/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim() }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to send reset link');
        setSent(true);
      } else if (mode === 'in') await signIn(email.trim(), password);
      else {
        const r = await signUp(email.trim(), password);
        if (r.needsConfirm) setSent(true);
      }
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <div>
        <MailCheck className="size-8 text-go" />
        <h2 className="mt-3 font-display text-2xl font-bold">Check your email</h2>
        <p className="mt-1 text-sm text-ink-2">
          We sent a {mode === 'forgot' ? 'password reset' : 'confirmation'} link to <span className="font-semibold">{email}</span>. Open it, then come back and sign in.
        </p>
        <Btn
          variant="line"
          className="mt-5"
          onClick={() => {
            setSent(false);
            setMode('in');
          }}
        >
          Back to sign in
        </Btn>
      </div>
    );

  return (
    <form onSubmit={submit}>
      <h2 className="font-display text-2xl font-bold">
        {mode === 'forgot' ? 'Reset your password' : mode === 'in' ? 'Welcome back' : 'Create your account'}
      </h2>
      <p className="mt-1 text-sm text-mute">
        {mode === 'forgot'
          ? 'Enter your email and we’ll send a reset link to your inbox.'
          : next
            ? 'Use the email the invite was sent to.'
            : 'For your team. Clients don’t need an account — they review through the link you send.'}
      </p>
      {mode !== 'forgot' && (
        <>
          <a
            href={next ? `/api/auth/google?next=${encodeURIComponent(next)}` : '/api/auth/google'}
            className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-card py-3 text-sm font-semibold transition hover:border-ink/40 hover:bg-paper/60"
          >
            <GoogleG /> Continue with Google
          </a>
          <div className="my-5 flex items-center gap-3 text-xs text-mute">
            <span className="h-px flex-1 bg-line" /> or use email <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}
      <div className="mt-6 space-y-4">
        <Field label="Work email">
          <input type="email" required autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {mode !== 'forgot' && (
          <Field label="Password" hint={mode === 'up' ? 'At least 6 characters.' : undefined}>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              className={inputCls}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
      </div>
      {mode === 'in' && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setErr('');
              setMode('forgot');
            }}
            className="text-xs font-semibold text-violet hover:underline"
          >
            Forgot password?
          </button>
        </div>
      )}
      {err && <p className="mt-3 text-sm font-medium text-stop">{err}</p>}
      <Btn type="submit" variant="ink" className="mt-5 w-full py-3" disabled={busy}>
        {busy ? 'Please wait…' : mode === 'forgot' ? 'Send reset link' : mode === 'in' ? 'Sign in' : 'Create account'}{' '}
        <ArrowRight className="size-4" />
      </Btn>
      <p className="mt-4 text-center text-sm text-mute">
        {mode === 'forgot' ? (
          <>
            Remembered it?{' '}
            <button
              type="button"
              onClick={() => {
                setErr('');
                setMode('in');
              }}
              className="font-semibold text-ink underline"
            >
              Back to sign in
            </button>
          </>
        ) : (
          <>
            {mode === 'in' ? 'New to Nodd?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setErr('');
                setMode(mode === 'in' ? 'up' : 'in');
              }}
              className="font-semibold text-ink underline"
            >
              {mode === 'in' ? 'Create an account' : 'Sign in'}
            </button>
          </>
        )}
      </p>
    </form>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function TeamSetup() {
  const { createTeam, joinTeam, signOut, email } = useNodd();
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [team, setTeam] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'create') await createTeam(team.trim(), name.trim());
      else await joinTeam(code.trim(), name.trim());
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <UsersRound className="size-7 text-violet" />
      <h2 className="mt-3 font-display text-2xl font-bold">Set up your team</h2>
      <p className="mt-1 text-sm text-mute">Signed in as {email}.</p>

      <div className="mt-5 grid grid-cols-2 rounded-xl border border-line p-1 text-sm">
        {(['create', 'join'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-lg py-1.5 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
          >
            {m === 'create' ? 'Start a new team' : 'Join with a code'}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {mode === 'create' ? (
          <Field label="Agency / team name" hint="We add two sample pieces so you can try it right away.">
            <input required className={inputCls} value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Pixel Chai Studio" />
          </Field>
        ) : (
          <Field label="Team code" hint="Ask a teammate — it’s on their Desk under “Invite your team”.">
            <input required className={`${inputCls} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C3D4" />
          </Field>
        )}
        <Field label="Your name">
          <input required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Meera Joshi" />
        </Field>
      </div>
      {err && <p className="mt-3 text-sm font-medium text-stop">{err}</p>}
      <Btn type="submit" variant="lime" className="mt-5 w-full py-3" disabled={busy}>
        {busy ? 'Setting up…' : mode === 'create' ? 'Create team' : 'Join team'} <ArrowRight className="size-4" />
      </Btn>
      <button type="button" onClick={signOut} className="mt-3 w-full text-center text-xs text-mute hover:text-ink">
        Use a different account
      </button>
    </form>
  );
}
