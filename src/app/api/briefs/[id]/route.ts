import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { notify } from '@/lib/nodd/notify';
import { canSeeBrand, isMemberRole, isTeamRole } from '@/lib/nodd/roles';
import { BriefModel } from '@/models';

/**
 * Owner / manager: assign, edit or cancel a request.
 * The assignee: move it to "in progress" (or back to open).
 * The client who asked: cancel it while nobody has started.
 */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { id } = await context.params;
    const brief = await BriefModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!brief || !ctx.canSee(brief.brandId)) return fail('Request not found', 404);

    const body = await req.json();
    const manager = ctx.can('manageBrands');
    const assignee = brief.assigneeId === ctx.session.userId;
    const asker = brief.createdBy === ctx.session.userId;

    if (body.status !== undefined) {
      const s = String(body.status);
      if (!['open', 'in_progress', 'cancelled'].includes(s)) return fail('Unknown status.', 400);
      const allowed = manager || (assignee && s !== 'cancelled') || (asker && s === 'cancelled' && brief.status === 'open');
      if (!allowed) return fail('You cannot change this request.', 403);
      if (brief.status === 'done') return fail('This request is already delivered.', 400);
      brief.status = s;
    }

    if (body.assigneeId !== undefined) {
      if (!manager) return fail('Only the owner or a manager can assign work.', 403);
      const to = String(body.assigneeId);
      if (to) {
        const m = (ctx.workspace.members as { userId: string; role?: string; brandIds?: string[] }[]).find((x) => x.userId === to);
        if (!m || !isMemberRole(m.role) || !isTeamRole(m.role) || !canSeeBrand(m.role, m.brandIds, brief.brandId)) {
          return fail('That person does not work on this client.', 400);
        }
      }
      const changed = brief.assigneeId !== to;
      brief.assigneeId = to;
      if (changed && to) {
        await notify(req, {
          workspaceId: ctx.wsId,
          userIds: [to],
          type: 'brief',
          title: `${ctx.member.name} assigned you “${brief.title}”`,
          body: [brief.format, brief.channel, brief.due ? `due ${brief.due}` : ''].filter(Boolean).join(' · '),
          link: '/',
          actorName: ctx.member.name,
          skipUserId: ctx.session.userId,
        });
      }
    }

    if (manager) {
      if (body.title !== undefined) {
        const t = String(body.title).trim();
        if (!t) return fail('Give the request a title.', 400);
        brief.title = t.slice(0, 140);
      }
      if (body.details !== undefined) brief.details = String(body.details).slice(0, 4000);
      if (body.due !== undefined) brief.due = String(body.due).slice(0, 10);
    }

    await brief.save();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
