import { NextResponse } from 'next/server';
import { fail, requireMember, type MemberCtx } from '@/lib/nodd/server-helpers';
import { AssetModel, CommentModel, EventModel } from '@/models';

async function loadComment(ctx: MemberCtx, id: string) {
  const comment = await CommentModel.findOne({ _id: id, workspaceId: ctx.wsId });
  if (!comment) return null;
  const asset = await AssetModel.findOne({ _id: comment.assetId, workspaceId: ctx.wsId }, { brandId: 1 }).lean<{ brandId: string }>();
  if (!asset || !ctx.canSee(asset.brandId)) return null;
  return comment;
}

/** Marks a requested change as fixed (or not). Team only. */
export async function PATCH(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('tickFix')) return fail('Only the team can mark changes as fixed.', 403);

    const { id } = await context.params;
    const comment = await loadComment(ctx, id);
    if (!comment) return fail('Comment not found', 404);

    comment.done = !comment.done;
    await comment.save();

    if (comment.done) {
      await EventModel.create({
        workspaceId: ctx.wsId,
        assetId: comment.assetId,
        kind: 'fixed',
        actorId: ctx.session.userId,
        actorName: ctx.member.name,
        body: `marked fixed: “${comment.body.slice(0, 50)}”`,
      });
    }

    return NextResponse.json({ done: comment.done });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/** Deletes a comment and its replies. Its author, or the owner / a manager. */
export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { id } = await context.params;
    const comment = await loadComment(ctx, id);
    if (!comment) return fail('Comment not found', 404);
    const mine = comment.authorId === ctx.session.userId;
    if (!mine && ctx.role !== 'owner' && ctx.role !== 'manager') return fail('You can only delete your own comments.', 403);

    await CommentModel.deleteMany({ workspaceId: ctx.wsId, $or: [{ _id: id }, { parentId: id }] });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
