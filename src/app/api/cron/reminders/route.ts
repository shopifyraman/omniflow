import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { runReminders } from '@/lib/nodd/notify';

/**
 * Sends reminders, overdue alerts and daily digests for every team.
 * Call it every hour from a scheduler (Vercel Cron, cron-job.org…) with
 * the header "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await connectDB();
    const result = await runReminders(req, undefined, true);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
