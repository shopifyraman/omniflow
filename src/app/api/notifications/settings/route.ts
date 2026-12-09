import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { mailEnabled } from '@/lib/mail';
import { NOTIFY_TYPES, readPrefs } from '@/lib/nodd/notify';
import { UserModel } from '@/models';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  await connectDB();
  const user = await UserModel.findById(session.userId, { notifyPrefs: 1 }).lean();
  return NextResponse.json({ prefs: readPrefs(user as never), types: NOTIFY_TYPES, mailEnabled: mailEnabled() });
}

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
    await connectDB();
    const b = await req.json();
    const off = Array.isArray(b.off) ? [...new Set<string>(b.off.map(String))].filter((t) => t in NOTIFY_TYPES) : [];
    const prefs = { email: b.email !== false, digest: b.digest === true, off };
    await UserModel.updateOne({ _id: session.userId }, { $set: { notifyPrefs: prefs } });
    return NextResponse.json({ prefs });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
