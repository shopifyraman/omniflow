import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/nodd/server-helpers';
import { CommentModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { assetId, versionId, text, pin, time, parentId, isFix } = await req.json();
    const wsId = String(ctx.workspace._id);
    const me = ctx.workspace.members.find((m: { userId: string }) => m.userId === ctx.session.userId);

    const comment = await CommentModel.create({
      workspaceId: wsId,
      assetId,
      versionId,
      authorId: ctx.session.userId,
      authorName: me?.name ?? 'Team',
      isClient: false,
      body: text,
      pinX: pin?.x ?? null,
      pinY: pin?.y ?? null,
      timeSec: time ?? null,
      parentId: parentId ?? null,
      isFix: Boolean(isFix),
      done: false,
    });

    if (!parentId) {
      await EventModel.create({
        workspaceId: wsId,
        assetId,
        kind: 'comment',
        actorId: ctx.session.userId,
        actorName: me?.name ?? 'Team',
        body: `${isFix ? 'asked for a fix' : 'commented'}: “${String(text).slice(0, 60)}”`,
      });
    }

    return NextResponse.json({ id: String(comment._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
