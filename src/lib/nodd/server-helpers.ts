import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { getSession } from '@/lib/auth';
import { BrandModel, WorkspaceModel } from '@/models';
import type { Asset, Brand, Brief, Comment, FeedEvent, Person } from './types';
import { can, canSeeBrand, isClientRole, isMemberRole, visibleBrandIds, type Action, type MemberRole } from './roles';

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

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Teams made before roles existed have members with no role. The first member (who made the team)
 * becomes the owner; everyone else becomes an employee who keeps access to every existing client,
 * so nobody loses what they could see before.
 */
async function upgradeLegacyMembers(ws: any) {
  if (ws.members.every((m: any) => isMemberRole(m.role))) return ws;
  const brands = await BrandModel.find({ workspaceId: String(ws._id) }, { _id: 1 }).lean();
  const allBrandIds = brands.map((b: any) => String(b._id));
  const members = ws.members.map((m: any, i: number) =>
    isMemberRole(m.role)
      ? m
      : { ...m, role: i === 0 ? 'owner' : 'employee', brandIds: i === 0 ? [] : allBrandIds },
  );
  await WorkspaceModel.updateOne({ _id: ws._id }, { $set: { members } });
  return { ...ws, members };
}

export interface MemberCtx {
  session: { userId: string; email: string };
  workspace: any;
  wsId: string;
  member: any;
  role: MemberRole;
  brandIds: string[];
  /** null = all brands */
  visible: string[] | null;
  canSee: (brandId: string) => boolean;
  can: (action: Action) => boolean;
}

/** Uploaded files live under /uploads; older pieces may point to an https URL. */
export function isMediaSrc(src: unknown): src is string {
  return typeof src === 'string' && (src.startsWith('/uploads/') || /^https:\/\//.test(src)) && src.length < 2000;
}

export const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Loads the signed-in person, their team and their role.
 * Returns a NextResponse (401/403) when they are not signed in or not in a team: return it as is.
 */
export async function requireMember(): Promise<MemberCtx | NextResponse> {
  const session = await getSession();
  if (!session) return fail('Please sign in.', 401);
  await connectDB();
  let ws: any = await WorkspaceModel.findOne({ 'members.userId': session.userId }).lean();
  if (!ws) return fail('You are not part of a team yet.', 403);
  ws = await upgradeLegacyMembers(ws);
  const member = ws.members.find((m: any) => m.userId === session.userId);
  const role = member.role as MemberRole;
  const brandIds = (member.brandIds ?? []).map(String);
  return {
    session,
    workspace: ws,
    wsId: String(ws._id),
    member,
    role,
    brandIds,
    visible: visibleBrandIds(role, brandIds),
    canSee: (brandId: string) => canSeeBrand(role, brandIds, brandId),
    can: (action: Action) => can(role, action),
  };
}

/** Mongo filter for the brands a member may see. */
export function brandFilter(ctx: MemberCtx) {
  return ctx.visible === null ? {} : { brandId: { $in: ctx.visible } };
}

export function serializePerson(m: any): Person {
  const access: MemberRole = isMemberRole(m.role) ? m.role : 'employee';
  const brandIds = (m.brandIds ?? []).map(String);
  return {
    id: String(m.userId),
    name: m.name,
    role: isClientRole(access) ? 'client' : 'team',
    access,
    brandIds,
    clientId: isClientRole(access) ? brandIds[0] : undefined,
    title: m.title ?? '',
    skills: m.skills ?? '',
    color: m.color ?? '#7C3AED',
  };
}

/** `forClient` hides the agency's internal notes. */
export function serializeBrand(b: any, forClient = false): Brand {
  return {
    id: String(b._id),
    name: b.name,
    color: b.color,
    tagline: b.tagline ?? '',
    contactName: b.contactName ?? '',
    contactEmail: b.contactEmail ?? '',
    phone: b.phone ?? '',
    website: b.website ?? '',
    socials: b.socials ?? '',
    platforms: (b.platforms ?? []).map(String),
    guidelines: b.guidelines ?? '',
    notes: forClient ? '' : (b.notes ?? ''),
    managerId: b.managerId ?? '',
    status: b.status ?? 'active',
    createdAt: new Date(b.createdAt ?? Date.now()).toISOString(),
  };
}

export function serializeBrief(b: any): Brief {
  return {
    id: String(b._id),
    brandId: String(b.brandId),
    title: b.title,
    details: b.details ?? '',
    format: b.format ?? 'Post',
    channel: b.channel ?? 'Instagram',
    due: b.due ?? '',
    references: b.references ?? '',
    createdBy: String(b.createdBy),
    createdByName: b.createdByName ?? '',
    assigneeId: b.assigneeId ?? '',
    status: b.status ?? 'open',
    assetId: b.assetId ?? '',
    createdAt: new Date(b.createdAt).toISOString(),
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
    assigneeId: String(a.assigneeId || a.ownerId || ''),
    briefId: a.briefId || undefined,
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
              by: v.decision.byUserId ? String(v.decision.byUserId) : `guest:${v.decision.by}`,
              at: new Date(v.decision.at).toISOString(),
              note: v.decision.note ?? undefined,
              reasons: (v.decision.reasons ?? []).map(String),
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
    doneInVersion: c.doneInVersion ?? undefined,
    internal: Boolean(c.internal),
    onCaption: Boolean(c.onCaption),
    mentions: (c.mentions ?? []).map(String),
    reactions: (c.reactions ?? []).map((r: any) => ({ emoji: r.emoji, by: r.by })),
    edited: Boolean(c.editedAt),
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
