import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import {
  brandFilter,
  requireMember,
  serializeAsset,
  serializeBrand,
  serializeComment,
  serializeEvent,
  serializePerson,
} from '@/lib/nodd/server-helpers';
import { isClientRole, isMemberRole } from '@/lib/nodd/roles';
import { AssetModel, BrandModel, CommentModel, EventModel, WorkspaceModel } from '@/models';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ phase: 'signed_out' });

    await connectDB();
    const inTeam = await WorkspaceModel.exists({ 'members.userId': session.userId });
    if (!inTeam) return NextResponse.json({ phase: 'no_team', meId: session.userId, email: session.email });

    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { wsId, workspace } = ctx;
    const brandQuery = ctx.visible === null ? { workspaceId: wsId } : { workspaceId: wsId, _id: { $in: ctx.visible } };
    const [brands, assets] = await Promise.all([
      BrandModel.find(brandQuery).sort({ createdAt: 1 }).lean(),
      AssetModel.find({ workspaceId: wsId, ...brandFilter(ctx) }).sort({ updatedAt: -1 }).lean(),
    ]);
    const assetIds = assets.map((a) => String(a._id));
    const [comments, events] = await Promise.all([
      CommentModel.find({ workspaceId: wsId, assetId: { $in: assetIds } }).sort({ createdAt: 1 }).lean(),
      EventModel.find({ workspaceId: wsId, assetId: { $in: assetIds } }).sort({ createdAt: -1 }).limit(200).lean(),
    ]);

    // Clients see the team plus the people from their own brand, never other clients.
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const members = (workspace.members ?? []).filter((m: any) => {
      if (!isClientRole(ctx.role)) return true;
      if (!isMemberRole(m.role) || !isClientRole(m.role)) return true;
      return (m.brandIds ?? []).some((b: string) => ctx.brandIds.includes(String(b)));
    });
    /* eslint-enable @typescript-eslint/no-explicit-any */

    return NextResponse.json({
      phase: 'ready',
      meId: session.userId,
      email: session.email,
      workspace: {
        id: wsId,
        name: workspace.name,
        // the join code lets people in as employees, so only the owner sees it
        joinCode: ctx.role === 'owner' ? workspace.joinCode : '',
      },
      people: members.map(serializePerson),
      brands: brands.map(serializeBrand),
      assets: assets.map(serializeAsset),
      comments: comments.map(serializeComment),
      events: events.map(serializeEvent),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
