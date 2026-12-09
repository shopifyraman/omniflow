import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'nodd_session';

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    // a guessable secret would let anyone forge a login
    if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is not set');
    return new TextEncoder().encode('nodd_dev_only_secret');
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
}

/** Signs a JWT for the authenticated user. */
export async function signSession(payload: SessionPayload, remember = false): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(remember ? '30d' : '12h')
    .sign(getSecret());
}

/** Reads and verifies the current session cookie, returning null when unauthenticated. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (typeof payload.userId === 'string' && typeof payload.email === 'string') {
      return { userId: payload.userId, email: payload.email };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Cookie settings for a new login. Without "keep me signed in" the cookie has no max-age,
 * so it ends when the browser closes and the next visit asks for a login again.
 */
export function sessionCookie(value: string, remember = false) {
  const { maxAge, ...rest } = SESSION_COOKIE_OPTIONS;
  return remember ? { ...rest, maxAge, value } : { ...rest, value };
}

export const SESSION_COOKIE_OPTIONS = {
  name: COOKIE_NAME,
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: 60 * 60 * 24 * 30,
};
