import { createRemoteJWKSet, jwtVerify } from 'jose';

// Google OAuth 2.0 (authorization-code flow), no extra library.
// Setup: Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web).

export const STATE_COOKIE = 'nodd_oauth_state';
export const NEXT_COOKIE = 'nodd_oauth_next';

/** Only same-site paths, so the sign-in can never bounce someone to another website. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') && next.length < 300 ? next : '/';
}
const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

export function googleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

/** Public base URL of the app. Set APP_URL in production (e.g. https://nodd.yourdomain.com). */
export function appUrl(req: Request) {
  return (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, '');
}

export function redirectUri(req: Request) {
  return `${appUrl(req)}/api/auth/google/callback`;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}

/** Exchanges the code for tokens and verifies Google's signed ID token. */
export async function exchangeCode(code: string, req: Request): Promise<GoogleProfile> {
  const cfg = googleConfig()!;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: redirectUri(req),
      grant_type: 'authorization_code',
    }),
  });
  const tokens = await res.json();
  if (!res.ok || !tokens.id_token) throw new Error(tokens.error_description || tokens.error || 'Google did not return a token');

  const { payload } = await jwtVerify(tokens.id_token, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: cfg.clientId,
  });
  if (typeof payload.email !== 'string' || payload.email_verified !== true) {
    throw new Error('Your Google email is not verified');
  }
  return {
    sub: String(payload.sub),
    email: payload.email.toLowerCase(),
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  };
}
