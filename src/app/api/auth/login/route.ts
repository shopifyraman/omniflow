import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { UserModel, WorkspaceModel } from '@/models';
import { sessionCookie, signSession } from '@/lib/auth';
import { isClientRole, type MemberRole } from '@/lib/nodd/roles';

/**
 * Email + password login. `as` is the login screen used: "team" (owner, manager, employee)
 * or "client" (client, client viewer). A team account can't sign in on the client screen and
 * the other way round, so nobody lands on the wrong dashboard by mistake.
 */
export async function POST(req: Request) {
  try {
    const { email, password, as, remember } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    await connectDB();
    const normalized = String(email).trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalized });
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (!user.passwordHash) {
      return NextResponse.json({ error: 'This account uses Google. Click “Continue with Google”.' }, { status: 401 });
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    const userId = String(user._id);
    if (as === 'team' || as === 'client') {
      const ws = await WorkspaceModel.findOne({ 'members.userId': userId }, { members: 1 }).lean<{ members: { userId: string; role: MemberRole }[] }>();
      const role = ws?.members.find((m) => m.userId === userId)?.role;
      if (role) {
        const client = isClientRole(role);
        if (as === 'team' && client) {
          return NextResponse.json({ error: 'This is a client account. Use the Client login tab.', wrongSide: 'client' }, { status: 403 });
        }
        if (as === 'client' && !client) {
          return NextResponse.json({ error: 'This is a team account. Use the Team login tab.', wrongSide: 'team' }, { status: 403 });
        }
      }
    }

    const token = await signSession({ userId, email: user.email }, Boolean(remember));
    const res = NextResponse.json({ userId, email: user.email });
    res.cookies.set(sessionCookie(token, Boolean(remember)));
    return res;
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
