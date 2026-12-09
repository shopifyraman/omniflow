import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { acceptInvite } from '@/lib/nodd/accept-invite';
import { InviteModel } from '@/models';

/**
 * Accept an invite without the email link: someone who signed up on their own sees the invites
 * sent to their email and accepts here. Only works for the account with that email.
 */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
    await connectDB();
    const { id } = await context.params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: 'Invite not found.' }, { status: 404 });
    const invite = await InviteModel.findOne({ _id: id, email: session.email.toLowerCase(), acceptedAt: null });
    if (!invite || invite.expiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: 'This invite is invalid, used or expired.' }, { status: 400 });
    }
    const { name } = await req.json().catch(() => ({ name: '' }));
    const failed = await acceptInvite(session, invite, name);
    if (failed) return NextResponse.json({ error: failed.error }, { status: failed.status });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
