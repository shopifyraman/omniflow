import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { runReminders } from '@/lib/nodd/notify';
import { NotificationModel, WorkspaceModel } from '@/models';

/** The bell: latest notifications and the unread count. Also sends any reminders that are due. */
export async function GET(req: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    await connectDB();

    const ws = await WorkspaceModel.findOne({ 'members.userId': session.userId }, { _id: 1 }).lean<{ _id: unknown }>();
    if (ws) await runReminders(req, String(ws._id)).catch((e) => console.error('Reminders failed:', e));

    const [items, unread] = await Promise.all([
      NotificationModel.find({ userId: session.userId }).sort({ createdAt: -1 }).limit(40).lean(),
      NotificationModel.countDocuments({ userId: session.userId, read: false }),
    ]);
    return NextResponse.json({
      unread,
      items: items.map((n) => ({
        id: String(n._id),
        type: n.type,
        title: n.title,
        body: n.body ?? '',
        link: n.link ?? '/',
        actorName: n.actorName ?? '',
        read: Boolean(n.read),
        at: new Date(n.createdAt).toISOString(),
      })),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/** Mark notifications read: { ids: [...] } or { all: true }. */
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    await connectDB();
    const body = await req.json();
    const filter: Record<string, unknown> = { userId: session.userId, read: false };
    if (!body.all) {
      if (!Array.isArray(body.ids)) return NextResponse.json({ error: 'ids must be a list.' }, { status: 400 });
      filter._id = { $in: body.ids.map(String).filter((x: string) => /^[a-f0-9]{24}$/i.test(x)) };
    }
    await NotificationModel.updateMany(filter, { $set: { read: true } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
