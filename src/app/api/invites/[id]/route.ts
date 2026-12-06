import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { InviteModel } from '@/models';

/** Cancels an open invite. The owner, or whoever sent it. */
export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { id } = await context.params;
    const invite = await InviteModel.findOne({ _id: id, workspaceId: ctx.wsId, acceptedAt: null });
    if (!invite) return fail('Invite not found', 404);
    if (ctx.role !== 'owner' && invite.invitedBy !== ctx.session.userId) return fail('Only the owner or the sender can cancel this invite.', 403);

    await invite.deleteOne();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
