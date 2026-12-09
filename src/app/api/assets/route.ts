import { NextResponse } from 'next/server';
import { fail, isMediaSrc, requireMember } from '@/lib/nodd/server-helpers';
import { clientsOf, notify } from '@/lib/nodd/notify';
import { isTeamRole, isMemberRole } from '@/lib/nodd/roles';
import { AssetModel, BrandModel, BriefModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('upload')) return fail('Only the team can upload work.', 403);

    const { title, brandId, format, channel, caption, due, version, briefId } = await req.json();
    if (!title || !String(title).trim()) return fail('Title is required.', 400);
    if (!brandId || !ctx.canSee(String(brandId))) return fail('You are not assigned to this client.', 403);
    const brand = await BrandModel.exists({ _id: brandId, workspaceId: ctx.wsId });
    if (!brand) return fail('Client not found.', 404);
    if (!version || !['image', 'video'].includes(version.kind) || !isMediaSrc(version.src)) {
      return fail('A valid image or video is required.', 400);
    }

    // uploading for a content request closes it and keeps its assignee
    const brief = briefId ? await BriefModel.findOne({ _id: briefId, workspaceId: ctx.wsId, brandId: String(brandId) }) : null;
    if (briefId && !brief) return fail('Content request not found.', 404);

    const members = ctx.workspace.members as { userId: string; role?: string; brandIds?: string[] }[];
    const assignee = brief?.assigneeId && members.some((m) => m.userId === brief.assigneeId && isMemberRole(m.role) && isTeamRole(m.role))
      ? brief.assigneeId
      : ctx.session.userId;

    const asset = await AssetModel.create({
      workspaceId: ctx.wsId,
      brandId: String(brandId),
      title: String(title).trim().slice(0, 140),
      format,
      channel,
      caption: String(caption ?? '').slice(0, 4000),
      due: String(due ?? '').slice(0, 10),
      ownerId: ctx.session.userId,
      assigneeId: assignee,
      briefId: brief ? String(brief._id) : '',
      status: 'in_review',
      versions: [
        {
          n: 1,
          kind: version.kind,
          src: version.src,
          fileName: version.fileName ?? undefined,
          note: String(version.note ?? '').slice(0, 1000),
          by: ctx.session.userId,
        },
      ],
    });

    if (brief) {
      brief.status = 'done';
      brief.assetId = String(asset._id);
      await brief.save();
    }

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: String(asset._id),
      kind: 'created',
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: brief ? `uploaded V1 for the request “${brief.title.slice(0, 50)}”` : 'uploaded V1',
    });

    await notify(req, {
      workspaceId: ctx.wsId,
      userIds: clientsOf(members, String(brandId)),
      type: 'review',
      title: `New for your review: “${asset.title}”`,
      body: `${ctx.member.name} sent ${asset.format.toLowerCase()} for ${asset.channel}. Take a look and approve or ask for changes.`,
      link: `/a/${String(asset._id)}`,
      actorName: ctx.member.name,
    });

    return NextResponse.json({ id: String(asset._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
