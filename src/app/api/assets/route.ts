import { NextResponse } from 'next/server';
import { fail, isMediaSrc, requireMember } from '@/lib/nodd/server-helpers';
import { AssetModel, BrandModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('upload')) return fail('Only the team can upload work.', 403);

    const { title, brandId, format, channel, caption, due, version } = await req.json();
    if (!title || !String(title).trim()) return fail('Title is required.', 400);
    if (!brandId || !ctx.canSee(String(brandId))) return fail('You are not assigned to this client.', 403);
    const brand = await BrandModel.exists({ _id: brandId, workspaceId: ctx.wsId });
    if (!brand) return fail('Client not found.', 404);
    if (!version || !['image', 'video'].includes(version.kind) || !isMediaSrc(version.src)) {
      return fail('A valid image or video is required.', 400);
    }

    const asset = await AssetModel.create({
      workspaceId: ctx.wsId,
      brandId: String(brandId),
      title: String(title).trim(),
      format,
      channel,
      caption: caption ?? '',
      due: due ?? '',
      ownerId: ctx.session.userId,
      status: 'in_review',
      versions: [
        {
          n: 1,
          kind: version.kind,
          src: version.src,
          fileName: version.fileName ?? undefined,
          note: version.note ?? '',
          by: ctx.session.userId,
        },
      ],
    });

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: String(asset._id),
      kind: 'created',
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: 'uploaded V1',
    });

    return NextResponse.json({ id: String(asset._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
