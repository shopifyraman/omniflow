import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { ROLE_LABEL, isClientRole, isMemberRole } from '@/lib/nodd/roles';
import { BrandModel, WorkspaceModel } from '@/models';

interface RawMember {
  userId: string;
  role?: string;
  title?: string;
  brandIds?: string[];
  phone?: string;
  skills?: string;
}

const ownerCount = (members: RawMember[]) => members.filter((m) => m.role === 'owner').length;

/** Owner only: change someone's role, clients, title or phone. */
export async function PATCH(req: Request, context: { params: Promise<{ userId: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('manageMembers')) return fail('Only the owner can change people.', 403);

    const { userId } = await context.params;
    const ws = await WorkspaceModel.findById(ctx.wsId);
    const member: RawMember | undefined = ws?.members.find((m: RawMember) => m.userId === userId);
    if (!ws || !member) return fail('Person not found', 404);

    const body = await req.json();
    if (body.role !== undefined) {
      const role: unknown = body.role;
      if (!isMemberRole(role)) return fail('Unknown role.', 400);
      if (member.role === 'owner' && role !== 'owner' && ownerCount(ws.members) <= 1) {
        return fail('The team needs at least one owner.', 400);
      }
      // keep the title in step when it was the old role's default
      if (!member.title || member.title === ROLE_LABEL[member.role as keyof typeof ROLE_LABEL]) member.title = ROLE_LABEL[role];
      member.role = role;
    }
    if (body.brandIds !== undefined) {
      if (!Array.isArray(body.brandIds)) return fail('brandIds must be a list.', 400);
      const ids = [...new Set(body.brandIds.map(String))] as string[];
      const found = await BrandModel.countDocuments({ workspaceId: ctx.wsId, _id: { $in: ids } });
      if (found !== ids.length) return fail('One of the clients was not found.', 400);
      member.brandIds = ids;
    }
    if (body.title !== undefined) member.title = String(body.title).trim().slice(0, 60);
    if (body.phone !== undefined) member.phone = String(body.phone).trim().slice(0, 30);
    if (body.skills !== undefined) member.skills = String(body.skills).trim().slice(0, 200);

    if (isClientRole(member.role as never) && !(member.brandIds ?? []).length) {
      return fail('A client must belong to at least one brand.', 400);
    }

    ws.markModified('members');
    await ws.save();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/** Owner only: remove someone from the team. Their uploads and comments stay. */
export async function DELETE(_req: Request, context: { params: Promise<{ userId: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('manageMembers')) return fail('Only the owner can remove people.', 403);

    const { userId } = await context.params;
    if (userId === ctx.session.userId) return fail('You cannot remove yourself.', 400);

    const res = await WorkspaceModel.updateOne({ _id: ctx.wsId }, { $pull: { members: { userId } } });
    if (!res.modifiedCount) return fail('Person not found', 404);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
