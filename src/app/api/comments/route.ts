import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { clientsOf, notify, teamOn } from '@/lib/nodd/notify';
import { findMentions } from '@/lib/nodd/mentions';
import { isClientRole } from '@/lib/nodd/roles';
import { AssetModel, CommentModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { assetId, versionId, text, pin, time, parentId, isFix, internal, onCaption } = await req.json();
    const body = String(text ?? '').trim();
    if (!body) return fail('Write a comment first.', 400);

    const asset = await AssetModel.findOne({ _id: assetId, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);
    if (!asset.versions.some((v: { _id: unknown }) => String(v._id) === String(versionId))) return fail('Version not found', 404);

    const fromClient = isClientRole(ctx.role);
    const parent = parentId ? await CommentModel.findOne({ _id: parentId, assetId: String(asset._id) }).lean<{ authorId?: string; internal?: boolean }>() : null;
    if (parentId && (!parent || (fromClient && parent.internal))) return fail('Comment not found', 404);
    // replies follow their thread; clients can never write internal notes
    const isInternal = !fromClient && (parent ? Boolean(parent.internal) : Boolean(internal));

    const members = ctx.workspace.members as { userId: string; name: string; role?: string; brandIds?: string[] }[];
    // people who can see this comment: the team on this client, plus the client's people unless it is internal
    const audience = [...teamOn(members, asset.brandId), ...(isInternal ? [] : clientsOf(members, asset.brandId))];
    const mentions = findMentions(body, members.filter((m) => audience.includes(m.userId)));

    const comment = await CommentModel.create({
      workspaceId: ctx.wsId,
      assetId: String(asset._id),
      versionId: String(versionId),
      authorId: ctx.session.userId,
      authorName: ctx.member.name,
      isClient: fromClient,
      body: body.slice(0, 4000),
      pinX: typeof pin?.x === 'number' ? pin.x : null,
      pinY: typeof pin?.y === 'number' ? pin.y : null,
      timeSec: typeof time === 'number' ? time : null,
      parentId: parentId ?? null,
      isFix: parentId ? false : Boolean(isFix),
      done: false,
      internal: isInternal,
      onCaption: !parentId && Boolean(onCaption),
      mentions,
    });

    if (!parentId) {
      await EventModel.create({
        workspaceId: ctx.wsId,
        assetId: String(asset._id),
        kind: 'comment',
        actorId: ctx.session.userId,
        actorName: ctx.member.name,
        body: `${isInternal ? 'added an internal note' : isFix ? 'asked for a fix' : 'commented'}: “${body.slice(0, 60)}”`,
      });
    }

    const link = `/a/${String(asset._id)}`;
    const me = ctx.session.userId;
    if (mentions.length) {
      await notify(req, {
        workspaceId: ctx.wsId,
        userIds: mentions,
        type: 'mention',
        title: `${ctx.member.name} mentioned you on “${asset.title}”`,
        body: `“${body.slice(0, 400)}”`,
        link,
        actorName: ctx.member.name,
        skipUserId: me,
      });
    }
    // who else hears about it (people already told through a mention are skipped)
    let others: string[] = [];
    if (parent?.authorId) others.push(parent.authorId);
    if (fromClient) others.push(...teamOn(members, asset.brandId).filter((id) => id === (asset.assigneeId || asset.ownerId) || !parentId));
    others = others.filter((id) => !mentions.includes(id) && audience.includes(id));
    if (others.length) {
      await notify(req, {
        workspaceId: ctx.wsId,
        userIds: others,
        type: 'comment',
        title: parentId
          ? `${ctx.member.name} replied on “${asset.title}”`
          : `${ctx.member.name} ${isFix ? 'asked for a change' : 'commented'} on “${asset.title}”`,
        body: `“${body.slice(0, 400)}”`,
        link,
        actorName: ctx.member.name,
        skipUserId: me,
      });
    }

    return NextResponse.json({ id: String(comment._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
