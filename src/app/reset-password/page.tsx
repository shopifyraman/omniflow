'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { BrandLogo } from '@/components/nodd/Logo';
import { Btn, Field, inputCls } from '@/components/nodd/ui';

function ResetForm() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!token) {
      setErr('Missing reset token. Please use the link from your email.');
      return;
    }
    if (password.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setErr('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reset password.');
      setDone(true);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div>
        <CheckCircle2 className="size-9 text-go" />
        <h1 className="mt-3 font-display text-2xl font-bold">Password updated</h1>
        <p className="mt-1 text-sm text-ink-2">Your password has been reset. You can now sign in with your new password.</p>
        <Link
          href="/"
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3 text-sm font-semibold text-paper transition hover:bg-ink/90"
        >
          Go to Sign in <ArrowRight className="size-4" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <KeyRound className="size-7 text-violet" />
      <h1 className="mt-3 font-display text-2xl font-bold">Set a new password</h1>
      <p className="mt-1 text-sm text-mute">Choose a new password for your Social Share account.</p>

      <div className="mt-6 space-y-4">
        <Field label="New password" hint="At least 6 characters.">
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <Field label="Confirm new password">
          <input
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            className={inputCls}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
      </div>

      {err && <p className="mt-3 text-sm font-medium text-stop">{err}</p>}

      <Btn type="submit" variant="ink" className="mt-5 w-full py-3" disabled={busy}>
        {busy ? 'Updating…' : 'Update password'} <ArrowRight className="size-4" />
      </Btn>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="grain flex min-h-screen flex-col items-center justify-center bg-paper px-6 py-12">
      <div className="mb-8">
        <Link href="/">
          <BrandLogo size={32} />
        </Link>
      </div>
      <div className="w-full max-w-md rounded-[28px] border border-line bg-card p-6 shadow-card md:p-8">
        <Suspense fallback={<p className="text-sm text-mute">Loading…</p>}>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}
