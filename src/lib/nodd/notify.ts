import { AssetModel, NotificationModel, UserModel, WorkspaceModel } from '@/models';
import { appUrl } from '@/lib/google';
import { noddEmail, sendMail } from '@/lib/mail';
import { APP_NAME } from '@/lib/brand';
import { canSeeBrand, isClientRole, isMemberRole, isTeamRole, type MemberRole } from './roles';

/** Kinds of notification. A person can switch each one off (User.notifyPrefs.off). */
export const NOTIFY_TYPES = {
  review: 'New work to review',
  decision: 'Approvals, change requests and rejections',
  comment: 'New comments and replies',
  mention: 'When someone @mentions me',
  brief: 'New content requests and assignments',
  reminder: 'Reminders and overdue alerts',
} as const;
export type NotifyType = keyof typeof NOTIFY_TYPES;

interface RawMember {
  userId: string;
  name?: string;
  role?: string;
  brandIds?: string[];
}

export interface Prefs {
  email: boolean;
  digest: boolean;
  off: string[];
}

export function readPrefs(u: { notifyPrefs?: Partial<Prefs> } | null | undefined): Prefs {
  return {
    email: u?.notifyPrefs?.email ?? true,
    digest: u?.notifyPrefs?.digest ?? false,
    off: (u?.notifyPrefs?.off ?? []).map(String),
  };
}

/** Who in the team works on a client: owner, plus managers/employees assigned to it. */
export function teamOn(members: RawMember[], brandId: string, roles?: MemberRole[]) {
  return members
    .filter((m) => isMemberRole(m.role) && isTeamRole(m.role) && canSeeBrand(m.role, m.brandIds, brandId))
    .filter((m) => !roles || roles.includes(m.role as MemberRole))
    .map((m) => m.userId);
}

/** Client-side people of a brand. `decidersOnly` leaves out client viewers. */
export function clientsOf(members: RawMember[], brandId: string, decidersOnly = false) {
  return members
    .filter((m) => isMemberRole(m.role) && isClientRole(m.role) && (m.brandIds ?? []).map(String).includes(String(brandId)))
    .filter((m) => !decidersOnly || m.role === 'client')
    .map((m) => m.userId);
}

export async function membersOf(workspaceId: string): Promise<RawMember[]> {
  const ws = await WorkspaceModel.findById(workspaceId).lean<{ members: RawMember[] }>();
  return ws?.members ?? [];
}

interface NotifyInput {
  workspaceId: string;
  userIds: string[];
  type: NotifyType;
  title: string;
  body?: string;
  /** path inside the app, e.g. /a/123 */
  link: string;
  actorName?: string;
  /** never notify the person who did the thing */
  skipUserId?: string | null;
}

/**
 * Saves an in-app notification for each person and emails the ones whose settings allow it.
 * Never throws: a failed notification must not fail the request that caused it.
 */
export async function notify(req: Request | null, input: NotifyInput) {
  try {
    const ids = [...new Set(input.userIds.map(String))].filter((id) => id && id !== input.skipUserId);
    if (!ids.length) return;
    await NotificationModel.insertMany(
      ids.map((userId) => ({
        workspaceId: input.workspaceId,
        userId,
        type: input.type,
        title: input.title.slice(0, 200),
        body: (input.body ?? '').slice(0, 600),
        link: input.link,
        actorName: input.actorName ?? '',
      })),
    );

    const users = await UserModel.find({ _id: { $in: ids } }, { email: 1, notifyPrefs: 1 }).lean<
      { email: string; notifyPrefs?: Partial<Prefs> }[]
    >();
    const to = users
      .filter((u) => {
        const p = readPrefs(u);
        return p.email && !p.digest && !p.off.includes(input.type);
      })
      .map((u) => u.email);
    if (!to.length) return;
    const base = req ? appUrl(req) : process.env.APP_URL || 'http://localhost:3000';
    const { html, text } = noddEmail({ title: input.title, body: input.body ?? '', cta: `Open ${APP_NAME}`, url: `${base}${input.link}` });
    await sendMail(to, input.title, html, text);
  } catch (err) {
    console.error('Notification failed:', err);
  }
}

// ---------- reminders, overdue alerts and the daily digest ----------

const HOUR = 3600_000;
const lastRun = new Map<string, number>();

/**
 * Sends what is due: 24h / 48h reminders for pieces still waiting on the client, overdue alerts,
 * and the daily digest. Safe to call often: each reminder is recorded so it goes out once.
 * Runs from /api/cron/reminders, and at most every 10 minutes per team when someone opens Nodd.
 */
export async function runReminders(req: Request | null, workspaceId?: string, force = false) {
  const key = workspaceId ?? '*';
  if (!force && Date.now() - (lastRun.get(key) ?? 0) < 10 * 60_000) return { skipped: true };
  lastRun.set(key, Date.now());

  let reminded = 0;
  let overdue = 0;
  const filter = workspaceId ? { workspaceId } : {};
  const memberCache = new Map<string, RawMember[]>();
  const getMembers = async (ws: string) => {
    if (!memberCache.has(ws)) memberCache.set(ws, await membersOf(ws));
    return memberCache.get(ws)!;
  };

  // 1) waiting on the client
  const waiting = await AssetModel.find({ ...filter, status: 'in_review', remindStage: { $lt: 2 } }).lean<
    { _id: unknown; workspaceId: string; brandId: string; title: string; remindStage?: number; versions: { n: number; createdAt: Date }[] }[]
  >();
  for (const a of waiting) {
    const latest = a.versions[a.versions.length - 1];
    if (!latest) continue;
    const age = Date.now() - new Date(latest.createdAt).getTime();
    const stage = age >= 48 * HOUR ? 2 : age >= 24 * HOUR ? 1 : 0;
    if (stage <= (a.remindStage ?? 0)) continue;
    const members = await getMembers(a.workspaceId);
    const link = `/a/${String(a._id)}`;
    await notify(req, {
      workspaceId: a.workspaceId,
      userIds: clientsOf(members, a.brandId, true),
      type: 'reminder',
      title: `Reminder: “${a.title}” is waiting for your review`,
      body: `V${latest.n} was sent ${stage === 2 ? 'two days' : 'a day'} ago. Approve it or tell the team what to change.`,
      link,
    });
    if (stage === 2) {
      await notify(req, {
        workspaceId: a.workspaceId,
        userIds: teamOn(members, a.brandId, ['owner', 'manager']),
        type: 'reminder',
        title: `No reply from the client on “${a.title}” for 48 hours`,
        body: 'Maybe give them a call or a WhatsApp nudge.',
        link,
      });
    }
    await AssetModel.updateOne({ _id: a._id }, { $set: { remindStage: stage } });
    reminded++;
  }

  // 2) past the due date and not finished
  const today = new Date().toISOString().slice(0, 10);
  const late = await AssetModel.find({
    ...filter,
    status: { $in: ['in_review', 'changes'] },
    due: { $ne: '', $lt: today },
  }).lean<{ _id: unknown; workspaceId: string; brandId: string; title: string; due: string; overdueFor?: string; assigneeId?: string; ownerId: string }[]>();
  for (const a of late) {
    if (a.overdueFor === a.due) continue;
    const members = await getMembers(a.workspaceId);
    await notify(req, {
      workspaceId: a.workspaceId,
      userIds: [a.assigneeId || a.ownerId, ...teamOn(members, a.brandId, ['owner', 'manager'])],
      type: 'reminder',
      title: `Overdue: “${a.title}”`,
      body: `It was due on ${a.due} and is still not approved.`,
      link: `/a/${String(a._id)}`,
    });
    await AssetModel.updateOne({ _id: a._id }, { $set: { overdueFor: a.due } });
    overdue++;
  }

  // 3) daily digest for people who chose it
  const digests = await sendDigests(req, workspaceId);
  return { reminded, overdue, digests };
}

async function sendDigests(req: Request | null, workspaceId?: string) {
  const dayAgo = new Date(Date.now() - 20 * HOUR);
  const users = await UserModel.find(
    { 'notifyPrefs.digest': true, 'notifyPrefs.email': { $ne: false }, $or: [{ digestSentAt: null }, { digestSentAt: { $lt: dayAgo } }] },
    { email: 1, notifyPrefs: 1, digestSentAt: 1 },
  ).lean<{ _id: unknown; email: string; notifyPrefs?: Partial<Prefs>; digestSentAt?: Date | null }[]>();
  let sent = 0;
  for (const u of users) {
    const since = u.digestSentAt ?? new Date(Date.now() - 24 * HOUR);
    const prefs = readPrefs(u);
    const items = await NotificationModel.find({
      userId: String(u._id),
      ...(workspaceId ? { workspaceId } : {}),
      read: false,
      createdAt: { $gt: since },
      type: { $nin: prefs.off },
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean<{ title: string }[]>();
    await UserModel.updateOne({ _id: u._id }, { $set: { digestSentAt: new Date() } });
    if (!items.length) continue;
    const base = req ? appUrl(req) : process.env.APP_URL || 'http://localhost:3000';
    const lines = items.map((n) => `• ${n.title}`).join('\n');
    const { html, text } = noddEmail({
      title: `Your ${APP_NAME} day: ${items.length} update${items.length > 1 ? 's' : ''}`,
      body: lines,
      cta: `Open ${APP_NAME}`,
      url: base,
    });
    await sendMail(u.email, `${APP_NAME} daily digest · ${items.length} update${items.length > 1 ? 's' : ''}`, html.replace(/• /g, '<br>• '), text);
    sent++;
  }
  return sent;
}
