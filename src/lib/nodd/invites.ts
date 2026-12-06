import crypto from 'crypto';

export const INVITE_DAYS = 7;

export function newInviteToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashInviteToken(raw) };
}

/** Only the hash is stored, so a database leak does not leak working invite links. */
export function hashInviteToken(raw: string) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

export const isEmail = (s: unknown): s is string => typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 200;
