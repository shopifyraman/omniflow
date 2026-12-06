import { NextResponse } from 'next/server';
import { fail, isMediaSrc, requireMember } from '@/lib/nodd/server-helpers';
import { AssetModel, CommentModel, EventModel } from '@/models';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('upload')) return fail('Only the team can upload new versions.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);

    const { kind, src, fileName, note } = await req.json();
    if (!['image', 'video'].includes(kind) || !isMediaSrc(src)) return fail('A valid image or video is required.', 400);

    const last = asset.versions[asset.versions.length - 1];
    const fixes = last ? await CommentModel.find({ assetId: id, versionId: String(last._id), isFix: true }).lean() : [];
    const done = fixes.filter((c) => c.done).length;
    const n = asset.versions.length + 1;

    asset.versions.push({ n, kind, src, fileName: fileName ?? undefined, note: note ?? '', by: ctx.session.userId });
    asset.status = 'in_review';
    await asset.save();

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: id,
      kind: 'version',
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: `uploaded V${n}${fixes.length ? ` · fixed ${done} of ${fixes.length}` : ''}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
