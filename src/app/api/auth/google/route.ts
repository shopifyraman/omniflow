import { NextResponse } from 'next/server';
import { NEXT_COOKIE, STATE_COOKIE, appUrl, googleConfig, redirectUri, safeNext } from '@/lib/google';

/** Step 1: send the browser to Google's account chooser. */
export async function GET(req: Request) {
  const cfg = googleConfig();
  if (!cfg) {
    return NextResponse.redirect(`${appUrl(req)}/?auth_error=${encodeURIComponent('Google sign-in is not set up yet.')}`);
  }

  const state = crypto.randomUUID();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: redirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  }).toString();

  const res = NextResponse.redirect(url.toString());
  // where to land after sign-in (e.g. back on an invite page)
  res.cookies.set({
    name: NEXT_COOKIE,
    value: safeNext(new URL(req.url).searchParams.get('next')),
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  // ties the callback to this browser (CSRF protection)
  res.cookies.set({
    name: STATE_COOKIE,
    value: state,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return res;
}
