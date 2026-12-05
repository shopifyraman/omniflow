import { connectDB } from '@/lib/mongodb';
import { getSession } from '@/lib/auth';
import { WorkspaceModel } from '@/models';
import type { Asset, Brand, Comment, FeedEvent, Person } from './types';

const MEMBER_COLORS = ['#7C3AED', '#059669', '#D97706', '#0891B2', '#BE123C', '#4F46E5', '#C2410C', '#2563EB'];

export function pickMemberColor(index: number): string {
  return MEMBER_COLORS[index % MEMBER_COLORS.length];
}

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/** Loads the authenticated user's session and first workspace, or null if not in one. */
export async function requireUser() {
  const session = await getSession();
  if (!session) return null;
  await connectDB();
  const ws = await WorkspaceModel.findOne({ 'members.userId': session.userId }).lean();
  return { session, workspace: ws };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function serializePerson(m: any): Person {
  return {
    id: String(m.userId),
    name: m.name,
    role: 'team',
    title: m.title ?? '',
    color: m.color ?? '#7C3AED',
  };
}

export function serializeBrand(b: any): Brand {
  return {
    id: String(b._id),
    name: b.name,
    color: b.color,
    tagline: b.tagline ?? '',
  };
}

export function serializeAsset(a: any): Asset {
  return {
    id: String(a._id),
    title: a.title,
    brandId: String(a.brandId),
    format: a.format,
    channel: a.channel,
    caption: a.caption ?? '',
    status: a.status,
    due: a.due ?? '',
    ownerId: String(a.ownerId ?? ''),
    shareToken: a.shareToken ?? undefined,
    createdAt: new Date(a.createdAt).toISOString(),
    updatedAt: new Date(a.updatedAt).toISOString(),
    versions: (a.versions ?? [])
      .slice()
      .sort((x: any, y: any) => x.n - y.n)
      .map((v: any) => ({
        id: String(v._id),
        n: v.n,
        kind: v.kind,
        src: v.src,
        fileName: v.fileName ?? undefined,
        note: v.note ?? '',
        by: v.by ?? '',
        at: new Date(v.createdAt).toISOString(),
        decision: v.decision
          ? {
              kind: v.decision.kind,
              by: `guest:${v.decision.by}`,
              at: new Date(v.decision.at).toISOString(),
              note: v.decision.note ?? undefined,
            }
          : undefined,
      })),
  };
}

export function serializeComment(c: any): Comment {
  return {
    id: String(c._id),
    assetId: String(c.assetId),
    versionId: String(c.versionId),
    by: c.authorId ? String(c.authorId) : `guest:${c.authorName}`,
    text: c.body,
    at: new Date(c.createdAt).toISOString(),
    pin: c.pinX != null && c.pinY != null ? { x: c.pinX, y: c.pinY } : undefined,
    time: c.timeSec ?? undefined,
    parentId: c.parentId ? String(c.parentId) : undefined,
    isFix: Boolean(c.isFix),
    done: Boolean(c.done),
  };
}

export function serializeEvent(e: any): FeedEvent {
  return {
    id: String(e._id),
    assetId: String(e.assetId),
    kind: e.kind,
    by: e.actorId ? String(e.actorId) : `guest:${e.actorName}`,
    at: new Date(e.createdAt).toISOString(),
    text: e.body,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
