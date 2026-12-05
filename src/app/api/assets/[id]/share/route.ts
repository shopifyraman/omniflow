import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireUser } from '@/lib/nodd/server-helpers';
import { AssetModel, EventModel } from '@/models';

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await context.params;
    const wsId = String(ctx.workspace._id);
    const asset = await AssetModel.findOne({ _id: id, workspaceId: wsId });
    if (!asset) return NextResponse.json({ error: 'Asset not found' }, { status: 404 });

    if (asset.shareToken) {
      return NextResponse.json({ token: asset.shareToken });
    }

    const token = crypto.randomBytes(20).toString('hex');
    asset.shareToken = token;
    await asset.save();

    const me = ctx.workspace.members.find((m: { userId: string }) => m.userId === ctx.session.userId);
    await EventModel.create({
      workspaceId: wsId,
      assetId: id,
      kind: 'shared',
      actorId: ctx.session.userId,
      actorName: me?.name ?? 'Team',
      body: 'created a client review link',
    });

    return NextResponse.json({ token });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
