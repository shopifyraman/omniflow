import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { connectDB } from '@/lib/mongodb';
import { UserModel } from '@/models';
import { SESSION_COOKIE_OPTIONS, signSession } from '@/lib/auth';
import { NEXT_COOKIE, STATE_COOKIE, appUrl, exchangeCode, googleConfig, safeNext } from '@/lib/google';

/** Step 2: Google sends the user back here with a one-time code. */
export async function GET(req: Request) {
  const base = appUrl(req);
  const fail = (msg: string) => {
    const res = NextResponse.redirect(`${base}/?auth_error=${encodeURIComponent(msg)}`);
    res.cookies.set({ name: STATE_COOKIE, value: '', path: '/', maxAge: 0 });
    return res;
  };

  const params = new URL(req.url).searchParams;
  if (params.get('error')) return fail('Google sign-in was cancelled.');
  if (!googleConfig()) return fail('Google sign-in is not set up yet.');

  const code = params.get('code');
  const state = params.get('state');
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  const next = safeNext(jar.get(NEXT_COOKIE)?.value);
  if (!code || !state || !expected || state !== expected) return fail('Sign-in expired. Please try again.');

  try {
    const g = await exchangeCode(code, req);
    await connectDB();

    // Same Google account, or same verified email (links an existing password account).
    let user = await UserModel.findOne({ $or: [{ googleId: g.sub }, { email: g.email }] });
    if (!user) {
      user = await UserModel.create({ email: g.email, googleId: g.sub, name: g.name, avatar: g.picture });
    } else if (!user.googleId) {
      user.googleId = g.sub;
      if (!user.name && g.name) user.name = g.name;
      if (!user.avatar && g.picture) user.avatar = g.picture;
      await user.save();
    }

    const token = await signSession({ userId: String(user._id), email: user.email });
    const res = NextResponse.redirect(`${base}${next}`);
    res.cookies.set({ ...SESSION_COOKIE_OPTIONS, value: token });
    res.cookies.set({ name: STATE_COOKIE, value: '', path: '/', maxAge: 0 });
    res.cookies.set({ name: NEXT_COOKIE, value: '', path: '/', maxAge: 0 });
    return res;
  } catch (err) {
    console.error('Google sign-in failed:', err);
    return fail('Google sign-in failed. Please try again.');
  }
}
