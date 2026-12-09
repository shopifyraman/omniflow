'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Building2, MailCheck, UsersRound } from 'lucide-react';
import { useNodd, type LoginSide } from '@/lib/nodd/store';
import { BrandLogo } from './Logo';
import { Btn, Field, PasswordInput, inputCls } from './ui';

/** Login screen only: logo + the sign-in card (then team setup on first login). */
export function Welcome() {
  const phase = useNodd((s) => s.phase);

  return (
    <div className="grain grid min-h-screen place-items-center bg-paper px-4 py-10">
      <div className="w-full max-w-md animate-rise">
        <div className="mb-6 flex justify-center">
          <BrandLogo size={34} />
        </div>
        <section className="rounded-[28px] border border-line bg-card p-6 shadow-card md:p-8">
          {phase === 'no_team' ? <TeamSetup /> : <AuthForm />}
        </section>
      </div>
    </div>
  );
}

/** Sign in / sign up / forgot. On the invite page it starts with the invited email and returns there after Google. */
export function AuthForm({
  initialEmail = '',
  initialMode = 'in',
  initialSide = 'team',
  next,
}: { initialEmail?: string; initialMode?: 'in' | 'up'; initialSide?: LoginSide; next?: string } = {}) {
  const { signIn, signUp } = useNodd();
  const [side, setSide] = useState<LoginSide>(initialSide);
  const [remember, setRemember] = useState(false);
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
      } else if (mode === 'in') await signIn(email.trim(), password, { side, remember });
      else {
        useNodd.setState({ loginSide: side });
        const r = await signUp(email.trim(), password);
        if (r.needsConfirm) setSent(true);
      }
    } catch (x) {
      const msg = (x as Error).message;
      if (mode === 'up' && /already exists/i.test(msg)) {
        // the account is there: switch to sign in, keeping the email and password typed
        setMode('in');
        setErr('This email already has an account. Press Sign in. Forgot the password? Use “Forgot password?”.');
      } else setErr(msg);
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
      {mode !== 'forgot' && (
        <div className="mb-5 grid grid-cols-2 rounded-xl border border-line p-1 text-sm" role="tablist" aria-label="Who is signing in">
          {(['team', 'client'] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={side === s}
              onClick={() => {
                setSide(s);
                setErr('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold ${side === s ? 'bg-ink text-paper' : 'text-mute hover:text-ink'}`}
            >
              {s === 'team' ? <Building2 className="size-4" /> : <Briefcase className="size-4" />}
              {s === 'team' ? 'Team login' : 'Client login'}
            </button>
          ))}
        </div>
      )}
      <h2 className="font-display text-2xl font-bold">
        {mode === 'forgot'
          ? 'Reset your password'
          : mode === 'in'
            ? side === 'team'
              ? 'Team sign in'
              : 'Client sign in'
            : side === 'team'
              ? 'Create your team account'
              : 'Create your client account'}
      </h2>
      <p className="mt-1 text-sm text-mute">
        {mode === 'forgot'
          ? 'Enter your email and we’ll send a reset link to your inbox.'
          : next
            ? 'Use the email the invite was sent to.'
            : side === 'team'
              ? 'For agency owners, managers and employees.'
              : 'For brands reviewing and approving their agency’s work. Use the email your agency invited.'}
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
            <PasswordInput
              required
              minLength={6}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
      </div>
      {mode === 'in' && (
        <div className="mt-3 flex items-center justify-between">
          <label className="flex items-center gap-2 text-xs text-ink-2">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-ink" />
            Keep me signed in for 30 days
          </label>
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
            {mode === 'in' ? 'New here?' : 'Already have an account?'}{' '}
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
  const { createTeam, joinTeam, signOut, email, pendingInvites, acceptPendingInvite, refresh, loginSide } = useNodd();
  // someone who used the Client login skips the agency questions
  const [mode, setMode] = useState<'pick' | 'create' | 'join' | 'client'>(loginSide === 'client' ? 'client' : 'pick');
  const [team, setTeam] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState(pendingInvites[0]?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setErr('');
    setBusy(true);
    try {
      await fn();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  const nameField = (
    <Field label="Your name" hint="This is how others see you on comments.">
      <input required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Meera Joshi" />
    </Field>
  );

  const footer = (
    <>
      {err && <p className="mt-3 text-sm font-medium text-stop">{err}</p>}
      <button type="button" onClick={signOut} className="mt-4 w-full text-center text-xs text-mute hover:text-ink">
        Signed in as {email} · use a different account
      </button>
    </>
  );

  // 1) someone already invited this email: that is almost always the right next step
  if (pendingInvites.length && (mode === 'pick' || mode === 'client')) {
    return (
      <div>
        <MailCheck className="size-7 text-go" />
        <h2 className="mt-3 font-display text-2xl font-bold">You’re invited</h2>
        <p className="mt-1 text-sm text-mute">Accept to open your dashboard.</p>
        <div className="mt-5 space-y-3">{nameField}</div>
        <ul className="mt-4 space-y-3">
          {pendingInvites.map((i) => (
            <li key={i.id} className="rounded-2xl border border-line bg-paper/60 p-4">
              <p className="text-sm">
                <span className="font-semibold">{i.invitedBy || 'Someone'}</span> invited you to <span className="font-semibold">{i.teamName}</span>
              </p>
              <p className="mt-0.5 text-xs text-mute">
                as {i.roleLabel}
                {i.brands.length ? ` for ${i.brands.join(', ')}` : ''}
              </p>
              <Btn variant="lime" className="mt-3 w-full" disabled={busy || !name.trim()} onClick={() => run(() => acceptPendingInvite(i.id, name.trim()))}>
                {busy ? 'Joining…' : 'Accept and continue'} <ArrowRight className="size-4" />
              </Btn>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setMode('create')} className="mt-4 text-xs font-semibold text-violet hover:underline">
          No, I want to start my own agency instead
        </button>
        {footer}
      </div>
    );
  }

  // 2) no invite: ask who they are
  if (mode === 'pick') {
    const choices = [
      { k: 'create' as const, icon: Building2, title: 'I run an agency or studio', text: 'Create your team, add clients and invite your people.' },
      { k: 'join' as const, icon: UsersRound, title: 'I work at an agency', text: 'Join your team with the code your owner gave you.' },
      { k: 'client' as const, icon: Briefcase, title: 'I’m a client (brand)', text: 'Review and approve the work your agency sends you.' },
    ];
    return (
      <div>
        <UsersRound className="size-7 text-violet" />
        <h2 className="mt-3 font-display text-2xl font-bold">Who are you?</h2>
        <p className="mt-1 text-sm text-mute">One step and you’re in.</p>
        <div className="mt-5 space-y-2.5">
          {choices.map(({ k, icon: Icon, title, text }) => (
            <button
              key={k}
              type="button"
              onClick={() => setMode(k)}
              className="flex w-full items-start gap-3 rounded-2xl border border-line px-4 py-3 text-left transition hover:border-ink/40 hover:bg-paper/60"
            >
              <Icon className="mt-0.5 size-5 shrink-0 text-violet" />
              <span>
                <span className="block text-sm font-semibold">{title}</span>
                <span className="block text-xs text-mute">{text}</span>
              </span>
              <ArrowRight className="ml-auto size-4 self-center text-mute" />
            </button>
          ))}
        </div>
        {footer}
      </div>
    );
  }

  const back = (
    <button type="button" onClick={() => setMode('pick')} className="mb-3 text-xs font-semibold text-mute hover:text-ink">
      ← Back
    </button>
  );

  // 3) a client without an invite: their agency has to add them
  if (mode === 'client') {
    return (
      <div>
        {back}
        <Briefcase className="size-7 text-violet" />
        <h2 className="mt-3 font-display text-2xl font-bold">Ask your agency to invite you</h2>
        <p className="mt-2 text-sm text-ink-2">
          Clients join through an invite so they only ever see their own brand. Send this to your agency:
        </p>
        <p className="mt-3 rounded-2xl bg-paper px-4 py-3 text-sm">
          “Please invite <span className="font-semibold">{email}</span> as a Client on Social Share.”
        </p>
        <p className="mt-3 text-xs text-mute">
          Once they do, you get an email. Or just come back here and press the button below. If they sent you a review link instead, open
          that link: it works without an account.
        </p>
        <Btn variant="ink" className="mt-5 w-full" disabled={busy} onClick={() => run(async () => { await refresh(); setBusy(false); })}>
          I’ve been invited, check again
        </Btn>
        {footer}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => (mode === 'create' ? createTeam(team.trim(), name.trim()) : joinTeam(code.trim(), name.trim())));
      }}
    >
      {back}
      <h2 className="font-display text-2xl font-bold">{mode === 'create' ? 'Create your agency' : 'Join your team'}</h2>
      <div className="mt-5 space-y-4">
        {mode === 'create' ? (
          <Field label="Agency / team name" hint="Your agency or studio name. You can change it later on the Team page.">
            <input required className={inputCls} value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Pixel Chai Studio" />
          </Field>
        ) : (
          <Field label="Team code" hint="Your owner finds it on the Team page. You join as an employee; they assign your clients.">
            <input required className={`${inputCls} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C3" />
          </Field>
        )}
        {nameField}
      </div>
      <Btn type="submit" variant="lime" className="mt-5 w-full py-3" disabled={busy}>
        {busy ? 'Setting up…' : mode === 'create' ? 'Create agency' : 'Join team'} <ArrowRight className="size-4" />
      </Btn>
      {footer}
    </form>
  );
}
