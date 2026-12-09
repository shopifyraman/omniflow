import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { notify, teamOn } from '@/lib/nodd/notify';
import { canSeeBrand, isMemberRole, isTeamRole } from '@/lib/nodd/roles';
import { BrandModel, BriefModel } from '@/models';

/** Create a content request. Clients ask for content; the owner or a manager can also add one and assign it. */
export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (ctx.role !== 'client' && !ctx.can('manageBrands')) return fail('Your role cannot create requests.', 403);

    const b = await req.json();
    const title = String(b.title ?? '').trim();
    if (!title) return fail('Give the request a title.', 400);
    const brandId = String(b.brandId ?? '');
    if (!brandId || !ctx.canSee(brandId) || !(await BrandModel.exists({ _id: brandId, workspaceId: ctx.wsId }))) {
      return fail('Client not found.', 404);
    }
    const due = String(b.due ?? '');
    if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return fail('Due date must be yyyy-mm-dd.', 400);

    const members = ctx.workspace.members as { userId: string; name: string; role?: string; brandIds?: string[] }[];
    let assigneeId = '';
    if (b.assigneeId && ctx.can('manageBrands')) {
      const m = members.find((x) => x.userId === String(b.assigneeId));
      if (!m || !isMemberRole(m.role) || !isTeamRole(m.role) || !canSeeBrand(m.role, m.brandIds, brandId)) {
        return fail('That person does not work on this client.', 400);
      }
      assigneeId = m.userId;
    }

    const brief = await BriefModel.create({
      workspaceId: ctx.wsId,
      brandId,
      title: title.slice(0, 140),
      details: String(b.details ?? '').slice(0, 4000),
      format: String(b.format ?? 'Post').slice(0, 30),
      channel: String(b.channel ?? 'Instagram').slice(0, 30),
      due,
      references: String(b.references ?? '').slice(0, 1000),
      createdBy: ctx.session.userId,
      createdByName: ctx.member.name,
      assigneeId,
      status: 'open',
    });

    const link = '/';
    if (ctx.role === 'client') {
      await notify(req, {
        workspaceId: ctx.wsId,
        userIds: teamOn(members, brandId, ['owner', 'manager']),
        type: 'brief',
        title: `${ctx.member.name} requested new content: “${brief.title}”`,
        body: [brief.format, brief.channel, due ? `due ${due}` : ''].filter(Boolean).join(' · '),
        link,
        actorName: ctx.member.name,
      });
    }
    if (assigneeId) {
      await notify(req, {
        workspaceId: ctx.wsId,
        userIds: [assigneeId],
        type: 'brief',
        title: `${ctx.member.name} assigned you “${brief.title}”`,
        body: [brief.format, brief.channel, due ? `due ${due}` : ''].filter(Boolean).join(' · '),
        link,
        actorName: ctx.member.name,
        skipUserId: ctx.session.userId,
      });
    }

    return NextResponse.json({ id: String(brief._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
