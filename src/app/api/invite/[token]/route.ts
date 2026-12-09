import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { hashInviteToken } from '@/lib/nodd/invites';
import { acceptInvite } from '@/lib/nodd/accept-invite';
import { ROLE_LABEL, type MemberRole } from '@/lib/nodd/roles';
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
    const { name } = await req.json().catch(() => ({ name: '' }));
    const failed = await acceptInvite(session, invite, name);
    if (failed) return NextResponse.json({ error: failed.error }, { status: failed.status });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
