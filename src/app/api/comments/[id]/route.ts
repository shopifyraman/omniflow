import { NextResponse } from 'next/server';
import { fail, requireMember, type MemberCtx } from '@/lib/nodd/server-helpers';
import { findMentions } from '@/lib/nodd/mentions';
import { isClientRole } from '@/lib/nodd/roles';
import { REACTIONS } from '@/lib/nodd/types';
import { AssetModel, CommentModel, EventModel } from '@/models';

async function loadComment(ctx: MemberCtx, id: string) {
  const comment = await CommentModel.findOne({ _id: id, workspaceId: ctx.wsId });
  if (!comment) return null;
  if (comment.internal && isClientRole(ctx.role)) return null;
  const asset = await AssetModel.findOne({ _id: comment.assetId, workspaceId: ctx.wsId }, { brandId: 1, versions: 1 }).lean<{
    brandId: string;
    versions: { n: number }[];
  }>();
  if (!asset || !ctx.canSee(asset.brandId)) return null;
  return { comment, asset };
}

/**
 * action "toggle": mark a requested change fixed, or resolve / reopen a comment (team, or the comment's author)
 * action "edit": change your own comment's text
 * action "react": add or remove an emoji reaction
 * No action = "toggle" (older clients).
 */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { id } = await context.params;
    const found = await loadComment(ctx, id);
    if (!found) return fail('Comment not found', 404);
    const { comment, asset } = found;
    const body = await req.json().catch(() => ({}));
    const action = body.action ?? 'toggle';
    const mine = comment.authorId === ctx.session.userId;

    if (action === 'toggle') {
      if (!ctx.can('tickFix') && !mine) return fail('Only the team or the person who wrote it can change this.', 403);
      comment.done = !comment.done;
      comment.doneInVersion = comment.done ? asset.versions.length : null;
      await comment.save();
      if (comment.done) {
        await EventModel.create({
          workspaceId: ctx.wsId,
          assetId: comment.assetId,
          kind: 'fixed',
          actorId: ctx.session.userId,
          actorName: ctx.member.name,
          body: `${comment.isFix ? 'marked fixed' : 'resolved'}: “${comment.body.slice(0, 50)}”`,
        });
      }
      return NextResponse.json({ done: comment.done });
    }

    if (action === 'edit') {
      if (!mine) return fail('You can only edit your own comments.', 403);
      const text = String(body.text ?? '').trim();
      if (!text) return fail('A comment cannot be empty.', 400);
      comment.body = text.slice(0, 4000);
      comment.editedAt = new Date();
      const members = ctx.workspace.members as { userId: string; name: string }[];
      comment.mentions = findMentions(comment.body, members);
      await comment.save();
      return NextResponse.json({ ok: true });
    }

    if (action === 'react') {
      const emoji = String(body.emoji ?? '');
      if (!REACTIONS.includes(emoji)) return fail('Unknown reaction.', 400);
      const list = (comment.reactions ?? []) as { emoji: string; by: string }[];
      const has = list.some((r) => r.emoji === emoji && r.by === ctx.session.userId);
      comment.reactions = has
        ? list.filter((r) => !(r.emoji === emoji && r.by === ctx.session.userId))
        : [...list, { emoji, by: ctx.session.userId }];
      await comment.save();
      return NextResponse.json({ ok: true });
    }

    return fail('Unknown action.', 400);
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
    const found = await loadComment(ctx, id);
    if (!found) return fail('Comment not found', 404);
    const mine = found.comment.authorId === ctx.session.userId;
    if (!mine && ctx.role !== 'owner' && ctx.role !== 'manager') return fail('You can only delete your own comments.', 403);

    await CommentModel.deleteMany({ workspaceId: ctx.wsId, $or: [{ _id: id }, { parentId: id }] });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
