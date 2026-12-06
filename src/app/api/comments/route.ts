import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { notifyTeam } from '@/lib/nodd/notify';
import { isClientRole } from '@/lib/nodd/roles';
import { AssetModel, CommentModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { assetId, versionId, text, pin, time, parentId, isFix } = await req.json();
    const body = String(text ?? '').trim();
    if (!body) return fail('Write a comment first.', 400);

    const asset = await AssetModel.findOne({ _id: assetId, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);
    if (!asset.versions.some((v: { _id: unknown }) => String(v._id) === String(versionId))) return fail('Version not found', 404);
    if (parentId && !(await CommentModel.exists({ _id: parentId, assetId: String(asset._id) }))) return fail('Comment not found', 404);

    const fromClient = isClientRole(ctx.role);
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
      isFix: Boolean(isFix),
      done: false,
    });

    if (!parentId) {
      await EventModel.create({
        workspaceId: ctx.wsId,
        assetId: String(asset._id),
        kind: 'comment',
        actorId: ctx.session.userId,
        actorName: ctx.member.name,
        body: `${isFix ? 'asked for a fix' : 'commented'}: “${body.slice(0, 60)}”`,
      });
      if (fromClient) {
        await notifyTeam(
          req,
          asset,
          `${isFix ? 'Change requested' : 'New comment'} on ${asset.title}`,
          `${ctx.member.name} ${isFix ? 'asked for a change' : 'commented'} on “${asset.title}”`,
          `“${body.slice(0, 400)}”`,
        );
      }
    }

    return NextResponse.json({ id: String(comment._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
