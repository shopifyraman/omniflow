import { CHANNELS } from './types';

const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);

/** Fields a client may edit about their own company (their brand kit and contacts). */
export const CLIENT_EDITABLE = ['contactName', 'contactEmail', 'phone', 'website', 'socials', 'guidelines'] as const;

/** Reads brand fields from a request body; only keys that are present are returned. */
export function readBrandFields(body: Record<string, unknown>, allowed?: readonly string[]) {
  const out: Record<string, unknown> = {};
  const ok = (k: string) => k in body && (!allowed || allowed.includes(k));
  if (ok('name')) {
    const name = clip(body.name, 80);
    if (!name) return { error: 'Client name is required.' };
    out.name = name;
  }
  if (ok('tagline')) out.tagline = clip(body.tagline, 160);
  if (ok('contactName')) out.contactName = clip(body.contactName, 80);
  if (ok('contactEmail')) {
    const e = clip(body.contactEmail, 120).toLowerCase();
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: 'That email does not look right.' };
    out.contactEmail = e;
  }
  if (ok('phone')) out.phone = clip(body.phone, 30);
  if (ok('website')) out.website = clip(body.website, 200);
  if (ok('socials')) out.socials = clip(body.socials, 300);
  if (ok('guidelines')) out.guidelines = clip(body.guidelines, 4000);
  if (ok('notes')) out.notes = clip(body.notes, 4000);
  if (ok('color')) {
    const c = clip(body.color, 7);
    if (!/^#[0-9a-fA-F]{6}$/.test(c)) return { error: 'Colour must look like #7C3AED.' };
    out.color = c;
  }
  if (ok('platforms')) {
    if (!Array.isArray(body.platforms)) return { error: 'platforms must be a list.' };
    out.platforms = [...new Set(body.platforms.map(String))].filter((p) => (CHANNELS as readonly string[]).includes(p));
  }
  if (ok('status')) {
    if (!['active', 'paused', 'archived'].includes(String(body.status))) return { error: 'Unknown status.' };
    out.status = String(body.status);
  }
  if (ok('managerId')) out.managerId = clip(body.managerId, 40);
  return { fields: out };
}
