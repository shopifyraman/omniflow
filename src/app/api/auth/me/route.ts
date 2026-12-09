import { NextResponse } from 'next/server';
import { SESSION_COOKIE_OPTIONS, getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import {
  brandFilter,
  requireMember,
  serializeAsset,
  serializeBrand,
  serializeBrief,
  serializeComment,
  serializeEvent,
  serializePerson,
} from '@/lib/nodd/server-helpers';
import { isClientRole, isMemberRole } from '@/lib/nodd/roles';
import { AssetModel, BrandModel, BriefModel, CommentModel, EventModel, InviteModel, UserModel, WorkspaceModel } from '@/models';
import { ROLE_LABEL, type MemberRole } from '@/lib/nodd/roles';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ phase: 'signed_out' });

    await connectDB();
    if (!(await UserModel.exists({ _id: session.userId }))) {
      const res = NextResponse.json({ phase: 'signed_out' });
      res.cookies.set({ ...SESSION_COOKIE_OPTIONS, value: '', maxAge: 0 });
      return res;
    }
    const inTeam = await WorkspaceModel.exists({ 'members.userId': session.userId });
    if (!inTeam) {
      // invites sent to this email, so someone who signed up on their own can still join the right team
      const open = await InviteModel.find({ email: session.email.toLowerCase(), acceptedAt: null, expiresAt: { $gt: new Date() } })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean<{ _id: unknown; workspaceId: string; role: MemberRole; brandIds: string[]; invitedByName: string; name: string }[]>();
      const [teams, brandDocs] = await Promise.all([
        WorkspaceModel.find({ _id: { $in: open.map((i) => i.workspaceId) } }, { name: 1 }).lean<{ _id: unknown; name: string }[]>(),
        BrandModel.find({ _id: { $in: open.flatMap((i) => i.brandIds ?? []) } }, { name: 1 }).lean<{ _id: unknown; name: string }[]>(),
      ]);
      const teamName = new Map(teams.map((t) => [String(t._id), t.name]));
      const brandName = new Map(brandDocs.map((b) => [String(b._id), b.name]));
      return NextResponse.json({
        phase: 'no_team',
        meId: session.userId,
        email: session.email,
        invites: open.map((i) => ({
          id: String(i._id),
          teamName: teamName.get(i.workspaceId) ?? 'a team',
          roleLabel: ROLE_LABEL[i.role] ?? i.role,
          role: i.role,
          invitedBy: i.invitedByName,
          name: i.name ?? '',
          brands: (i.brandIds ?? []).map((b) => brandName.get(String(b))).filter(Boolean),
        })),
      });
    }

    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { wsId, workspace } = ctx;
    const brandQuery = ctx.visible === null ? { workspaceId: wsId } : { workspaceId: wsId, _id: { $in: ctx.visible } };
    const forClient = isClientRole(ctx.role);
    const [brands, assets, briefs] = await Promise.all([
      BrandModel.find(brandQuery).sort({ createdAt: 1 }).lean(),
      AssetModel.find({ workspaceId: wsId, ...brandFilter(ctx) }).sort({ updatedAt: -1 }).lean(),
      BriefModel.find({ workspaceId: wsId, ...brandFilter(ctx) }).sort({ createdAt: -1 }).limit(300).lean(),
    ]);
    const assetIds = assets.map((a) => String(a._id));
    const [comments, events] = await Promise.all([
      // internal team notes are never sent to clients
      CommentModel.find({ workspaceId: wsId, assetId: { $in: assetIds }, ...(forClient ? { internal: { $ne: true } } : {}) })
        .sort({ createdAt: 1 })
        .lean(),
      EventModel.find({
        workspaceId: wsId,
        assetId: { $in: assetIds },
        ...(forClient ? { body: { $not: /^added an internal note/ }, kind: { $ne: 'assigned' } } : {}),
      }).sort({ createdAt: -1 }).limit(200).lean(),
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
      brands: brands.map((b) => serializeBrand(b, forClient)),
      briefs: briefs.map(serializeBrief),
      assets: assets.map(serializeAsset),
      comments: comments.map(serializeComment),
      events: events.map(serializeEvent),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
