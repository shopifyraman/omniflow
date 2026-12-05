import { NextResponse } from 'next/server';
import { requireUser, serializeAsset, serializeBrand, serializeComment, serializeEvent, serializePerson } from '@/lib/nodd/server-helpers';
import { AssetModel, BrandModel, CommentModel, EventModel } from '@/models';

export async function GET() {
  try {
    const ctx = await requireUser();
    if (!ctx) {
      return NextResponse.json({ phase: 'signed_out' });
    }

    const { session, workspace } = ctx;
    if (!workspace) {
      return NextResponse.json({
        phase: 'no_team',
        meId: session.userId,
        email: session.email,
      });
    }

    const wsId = String(workspace._id);
    const [brands, assets, comments, events] = await Promise.all([
      BrandModel.find({ workspaceId: wsId }).sort({ createdAt: 1 }).lean(),
      AssetModel.find({ workspaceId: wsId }).sort({ updatedAt: -1 }).lean(),
      CommentModel.find({ workspaceId: wsId }).sort({ createdAt: 1 }).lean(),
      EventModel.find({ workspaceId: wsId }).sort({ createdAt: -1 }).limit(200).lean(),
    ]);

    return NextResponse.json({
      phase: 'ready',
      meId: session.userId,
      email: session.email,
      workspace: {
        id: wsId,
        name: workspace.name,
        joinCode: workspace.joinCode,
      },
      people: (workspace.members ?? []).map(serializePerson),
      brands: brands.map(serializeBrand),
      assets: assets.map(serializeAsset),
      comments: comments.map(serializeComment),
      events: events.map(serializeEvent),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
