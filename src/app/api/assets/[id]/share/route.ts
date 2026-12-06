import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { AssetModel, EventModel } from '@/models';

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('share')) return fail('Only the team can create client links.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);

    if (asset.shareToken) return NextResponse.json({ token: asset.shareToken });

    const token = crypto.randomBytes(20).toString('hex');
    asset.shareToken = token;
    await asset.save();

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: id,
      kind: 'shared',
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: 'created a client review link',
    });

    return NextResponse.json({ token });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
