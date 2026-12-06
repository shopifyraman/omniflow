import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { hashInviteToken } from '@/lib/nodd/invites';
import { pickMemberColor } from '@/lib/nodd/server-helpers';
import { ROLE_LABEL, isClientRole, type MemberRole } from '@/lib/nodd/roles';
import { BrandModel, InviteModel, WorkspaceModel } from '@/models';

async function findOpenInvite(token: string) {
  await connectDB();
  const invite = await InviteModel.findOne({ tokenHash: hashInviteToken(token), acceptedAt: null });
  if (!invite || invite.expiresAt.getTime() < Date.now()) return null;
  return invite;
}

/** Public: what the invite is for, so the page can show it before sign-in. */
export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    const invite = await findOpenInvite(token);
    if (!invite) return NextResponse.json({ valid: false });

    const [ws, brands] = await Promise.all([
      WorkspaceModel.findById(invite.workspaceId, { name: 1 }).lean<{ name: string }>(),
      BrandModel.find({ _id: { $in: invite.brandIds } }, { name: 1 }).lean<{ name: string }[]>(),
    ]);
    return NextResponse.json({
      valid: true,
      email: invite.email,
      name: invite.name,
      role: invite.role,
      roleLabel: ROLE_LABEL[invite.role as MemberRole],
      teamName: ws?.name ?? 'a team',
      invitedBy: invite.invitedByName,
      brands: brands.map((b) => b.name),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/** Accepts the invite for the signed-in account, which must use the invited email. */
export async function POST(req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

    const { token } = await context.params;
    const invite = await findOpenInvite(token);
    if (!invite) return NextResponse.json({ error: 'This invite is invalid, used or expired.' }, { status: 400 });
    if (session.email.toLowerCase() !== invite.email) {
      return NextResponse.json(
        { error: `This invite is for ${invite.email}. Sign out and sign in with that email.` },
        { status: 403 },
      );
    }

    const { name } = await req.json().catch(() => ({ name: '' }));
    const myName = String(name || invite.name || session.email.split('@')[0]).trim().slice(0, 80);

    const other = await WorkspaceModel.findOne({ 'members.userId': session.userId }, { _id: 1 }).lean<{ _id: unknown }>();
    if (other && String(other._id) !== invite.workspaceId) {
      return NextResponse.json({ error: 'This account is already in another team.' }, { status: 409 });
    }
    if (other) {
      invite.acceptedAt = new Date();
      await invite.save();
      return NextResponse.json({ ok: true });
    }

    // keep only clients that still exist
    const brands = await BrandModel.find({ workspaceId: invite.workspaceId, _id: { $in: invite.brandIds } }, { _id: 1 }).lean();
    const brandIds = brands.map((b) => String(b._id));
    if (isClientRole(invite.role as MemberRole) && !brandIds.length) {
      return NextResponse.json({ error: 'The client for this invite was removed. Ask for a new invite.' }, { status: 400 });
    }

    const ws = await WorkspaceModel.findById(invite.workspaceId);
    if (!ws) return NextResponse.json({ error: 'This team no longer exists.' }, { status: 404 });
    ws.members.push({
      userId: session.userId,
      name: myName,
      title: ROLE_LABEL[invite.role as MemberRole],
      color: pickMemberColor(ws.members.length),
      role: invite.role,
      brandIds,
    });
    await ws.save();

    invite.acceptedAt = new Date();
    await invite.save();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
