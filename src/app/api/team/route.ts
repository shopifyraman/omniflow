import { NextResponse } from 'next/server';
import { requireMember } from '@/lib/nodd/server-helpers';
import { canSeeBrand, isClientRole, isMemberRole, type MemberRole } from '@/lib/nodd/roles';
import { BrandModel, InviteModel, UserModel } from '@/models';

interface RawMember {
  userId: string;
  name: string;
  title?: string;
  color?: string;
  role?: MemberRole;
  brandIds?: string[];
  phone?: string;
  skills?: string;
  createdAt?: Date;
}

/** People and open invites this person may see, with emails. */
export async function GET() {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const overlaps = (ids: string[] = []) => ids.some((b) => ctx.canSee(String(b)));
    const members = (ctx.workspace.members as RawMember[]).filter((m) => {
      if (ctx.role === 'owner' || m.userId === ctx.session.userId) return true;
      const role = isMemberRole(m.role) ? m.role : 'employee';
      if (isClientRole(ctx.role)) {
        // a client sees their own people and the team members on their account
        return role === 'owner' || overlaps(m.brandIds);
      }
      return !isClientRole(role) || overlaps(m.brandIds);
    });

    const users = await UserModel.find({ _id: { $in: members.map((m) => m.userId) } }, { email: 1 }).lean<{ _id: unknown; email: string }[]>();
    const emailOf = new Map(users.map((u) => [String(u._id), u.email]));

    const canManageInvites = ctx.can('invite');
    const invites = canManageInvites
      ? await InviteModel.find({
          workspaceId: ctx.wsId,
          acceptedAt: null,
          expiresAt: { $gt: new Date() },
          ...(ctx.role === 'owner' ? {} : { invitedBy: ctx.session.userId }),
        })
          .sort({ createdAt: -1 })
          .lean()
      : [];

    const brands = await BrandModel.find(
      ctx.visible === null ? { workspaceId: ctx.wsId } : { workspaceId: ctx.wsId, _id: { $in: ctx.visible } },
      { name: 1, color: 1 },
    )
      .sort({ createdAt: 1 })
      .lean<{ _id: unknown; name: string; color: string }[]>();

    return NextResponse.json({
      me: { id: ctx.session.userId, role: ctx.role },
      members: members.map((m) => {
        const role: MemberRole = isMemberRole(m.role) ? m.role : 'employee';
        return {
          id: m.userId,
          name: m.name,
          email: emailOf.get(m.userId) ?? '',
          role,
          title: m.title ?? '',
          color: m.color ?? '#7C3AED',
          phone: m.phone ?? '',
          skills: m.skills ?? '',
          // only show clients the viewer can see
          brandIds: (m.brandIds ?? []).map(String).filter((b) => canSeeBrand(ctx.role, ctx.brandIds, b)),
          joinedAt: m.createdAt ? new Date(m.createdAt).toISOString() : null,
        };
      }),
      invites: invites.map((i) => ({
        id: String(i._id),
        email: i.email,
        name: i.name,
        role: i.role,
        brandIds: (i.brandIds ?? []).map(String),
        invitedByName: i.invitedByName,
        expiresAt: new Date(i.expiresAt).toISOString(),
      })),
      brands: brands.map((b) => ({ id: String(b._id), name: b.name, color: b.color })),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
