import { NextResponse } from 'next/server';
import { fail, isMediaSrc, requireMember } from '@/lib/nodd/server-helpers';
import { clientsOf, notify } from '@/lib/nodd/notify';
import { AssetModel, CommentModel, EventModel } from '@/models';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('upload')) return fail('Only the team can upload new versions.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);

    const { kind, src, fileName, note, unlock } = await req.json();
    if (!['image', 'video'].includes(kind) || !isMediaSrc(src)) return fail('A valid image or video is required.', 400);
    // an approved version is locked: changing it needs a deliberate new round
    if (asset.status === 'approved' && unlock !== true) {
      return fail('This piece is approved and locked. Confirm to start a new round.', 409);
    }

    const last = asset.versions[asset.versions.length - 1];
    const fixes = last ? await CommentModel.find({ assetId: id, versionId: String(last._id), isFix: true, parentId: null }).lean() : [];
    const done = fixes.filter((c) => c.done).length;
    const n = asset.versions.length + 1;

    asset.versions.push({ n, kind, src, fileName: fileName ?? undefined, note: String(note ?? '').slice(0, 1000), by: ctx.session.userId });
    asset.status = 'in_review';
    asset.remindStage = 0;
    await asset.save();

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: id,
      kind: 'version',
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: `uploaded V${n}${fixes.length ? ` · fixed ${done} of ${fixes.length}` : ''}`,
    });

    await notify(req, {
      workspaceId: ctx.wsId,
      userIds: clientsOf(ctx.workspace.members, asset.brandId),
      type: 'review',
      title: `V${n} of “${asset.title}” is ready for your review`,
      body: [note ? `What changed: ${String(note).slice(0, 300)}` : '', fixes.length ? `${done} of ${fixes.length} requested changes marked fixed.` : '']
        .filter(Boolean)
        .join('\n'),
      link: `/a/${id}`,
      actorName: ctx.member.name,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
