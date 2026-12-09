import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { notify } from '@/lib/nodd/notify';
import { canSeeBrand, isMemberRole, isTeamRole } from '@/lib/nodd/roles';
import { AssetModel, EventModel } from '@/models';

/**
 * Team edits to a piece: title, caption, due date (anyone on the team who can upload),
 * and the assignee (owner or manager only).
 */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('upload')) return fail('Only the team can change this.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);

    const body = await req.json();
    if (body.title !== undefined) {
      const t = String(body.title).trim();
      if (!t) return fail('Title is required.', 400);
      asset.title = t.slice(0, 140);
    }
    if (body.caption !== undefined) asset.caption = String(body.caption).slice(0, 4000);
    if (body.due !== undefined) {
      const due = String(body.due);
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return fail('Due date must be yyyy-mm-dd.', 400);
      asset.due = due;
    }

    let assignedTo: string | null = null;
    if (body.assigneeId !== undefined && String(body.assigneeId) !== String(asset.assigneeId || asset.ownerId)) {
      if (!ctx.can('manageBrands')) return fail('Only the owner or a manager can assign work.', 403);
      const m = (ctx.workspace.members as { userId: string; name: string; role?: string; brandIds?: string[] }[]).find(
        (x) => x.userId === String(body.assigneeId),
      );
      if (!m || !isMemberRole(m.role) || !isTeamRole(m.role) || !canSeeBrand(m.role, m.brandIds, asset.brandId)) {
        return fail('That person does not work on this client.', 400);
      }
      asset.assigneeId = m.userId;
      assignedTo = m.userId;
      await EventModel.create({
        workspaceId: ctx.wsId,
        assetId: id,
        kind: 'assigned',
        actorId: ctx.session.userId,
        actorName: ctx.member.name,
        body: `assigned it to ${m.name}`,
      });
    }

    await asset.save();
    if (assignedTo) {
      await notify(req, {
        workspaceId: ctx.wsId,
        userIds: [assignedTo],
        type: 'brief',
        title: `${ctx.member.name} assigned “${asset.title}” to you`,
        body: asset.due ? `Due ${asset.due}.` : '',
        link: `/a/${id}`,
        actorName: ctx.member.name,
        skipUserId: ctx.session.userId,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
