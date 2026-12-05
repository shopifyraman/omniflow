import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/nodd/server-helpers';
import { AssetModel, CommentModel, EventModel } from '@/models';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const wsId = String(ctx.workspace._id);
    const asset = await AssetModel.findOne({ _id: id, workspaceId: wsId });
    if (!asset) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });

    const { kind, src, fileName, note } = await req.json();
    const last = asset.versions[asset.versions.length - 1];
    const fixes = last ? await CommentModel.find({ assetId: id, versionId: String(last._id), isFix: true }).lean() : [];
    const done = fixes.filter((c) => c.done).length;
    const n = asset.versions.length + 1;

    asset.versions.push({
      n,
      kind,
      src,
      fileName: fileName ?? undefined,
      note: note ?? '',
      by: ctx.session.userId,
    });
    asset.status = 'in_review';
    await asset.save();

    const me = ctx.workspace.members.find((m: { userId: string }) => m.userId === ctx.session.userId);
    await EventModel.create({
      workspaceId: wsId,
      assetId: id,
      kind: 'version',
      actorId: ctx.session.userId,
      actorName: me?.name ?? 'Team',
      body: `uploaded V${n}${fixes.length ? ` · fixed ${done} of ${fixes.length}` : ''}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
