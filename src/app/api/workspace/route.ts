import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { fail, generateJoinCode, pickMemberColor, requireMember } from '@/lib/nodd/server-helpers';
import { WorkspaceModel } from '@/models';

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { action, teamName, code, myName } = await req.json();
    if (!myName) return NextResponse.json({ error: 'Your name is required.' }, { status: 400 });

    await connectDB();
    // one team per account: a second team would make the role checks ambiguous
    const current = await WorkspaceModel.findOne({ 'members.userId': session.userId }, { _id: 1 }).lean<{ _id: unknown }>();
    if (current) return NextResponse.json({ workspaceId: String(current._id) });

    if (action === 'create') {
      if (!teamName) return NextResponse.json({ error: 'Team name is required.' }, { status: 400 });
      const ws = await WorkspaceModel.create({
        name: String(teamName).trim().slice(0, 80),
        joinCode: generateJoinCode(),
        members: [
          {
            userId: session.userId,
            name: String(myName).trim(),
            title: 'Owner',
            color: pickMemberColor(0),
            role: 'owner',
            brandIds: [],
          },
        ],
      });
      return NextResponse.json({ workspaceId: String(ws._id) });
    }

    if (action === 'join') {
      if (!code) return NextResponse.json({ error: 'Join code is required.' }, { status: 400 });
      const ws = await WorkspaceModel.findOne({ joinCode: String(code).trim().toUpperCase() });
      if (!ws) return NextResponse.json({ error: 'Invalid team join code.' }, { status: 404 });

      const already = ws.members.some((m: { userId: string }) => m.userId === session.userId);
      if (!already) {
        ws.members.push({
          userId: session.userId,
          name: String(myName).trim(),
          title: 'Team',
          color: pickMemberColor(ws.members.length),
          // joining with the code makes you an employee with no clients until the owner assigns some
          role: 'employee',
          brandIds: [],
        });
        await ws.save();
      }
      return NextResponse.json({ workspaceId: String(ws._id) });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/** Owner only: rename the team (the agency name everyone sees). */
export async function PATCH(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (ctx.role !== 'owner') return fail('Only the owner can rename the team.', 403);
    const { name } = await req.json();
    const clean = String(name ?? '').trim().slice(0, 80);
    if (!clean) return fail('Team name is required.', 400);
    await WorkspaceModel.updateOne({ _id: ctx.wsId }, { $set: { name: clean } });
    return NextResponse.json({ ok: true, name: clean });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
