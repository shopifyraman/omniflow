import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/nodd/server-helpers';
import { CommentModel, EventModel } from '@/models';

export async function PATCH(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const wsId = String(ctx.workspace._id);
    const comment = await CommentModel.findOne({ _id: id, workspaceId: wsId });
    if (!comment) return NextResponse.json({ error: 'Comment not found' }, { status: 404 });

    comment.done = !comment.done;
    await comment.save();

    if (comment.done) {
      const me = ctx.workspace.members.find((m: { userId: string }) => m.userId === ctx.session.userId);
      await EventModel.create({
        workspaceId: wsId,
        assetId: comment.assetId,
        kind: 'fixed',
        actorId: ctx.session.userId,
        actorName: me?.name ?? 'Team',
        body: `marked fixed: “${comment.body.slice(0, 50)}”`,
      });
    }

    return NextResponse.json({ done: comment.done });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const wsId = String(ctx.workspace._id);
    await CommentModel.deleteMany({ workspaceId: wsId, $or: [{ _id: id }, { parentId: id }] });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
