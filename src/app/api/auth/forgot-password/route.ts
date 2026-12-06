import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { sendPasswordResetEmail } from '@/lib/mailer';
import { UserModel } from '@/models';
import { appUrl } from '@/lib/google';

const COOLDOWN_MS = 60 * 1000;

export async function POST(req: Request) {
  try {
    const { email } = await req.json();
    if (!email) {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
    }

    await connectDB();
    const normalized = String(email).trim().toLowerCase();
    const user = await UserModel.findOne({ email: normalized });

    // At most one email a minute per account, so nobody can flood an inbox.
    const recent = user?.resetRequestedAt && Date.now() - new Date(user.resetRequestedAt).getTime() < COOLDOWN_MS;
    if (user && !recent) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      user.resetTokenHash = tokenHash;
      user.resetTokenExpires = new Date(Date.now() + 15 * 60 * 1000);
      user.resetRequestedAt = new Date();
      await user.save();

      const resetUrl = `${appUrl(req)}/reset-password?token=${rawToken}`;
      try {
        await sendPasswordResetEmail(user.email, resetUrl);
      } catch (err) {
        // same answer either way, so the response never reveals whether an account exists
        console.error('Reset email failed:', err);
      }
    }

    return NextResponse.json({
      ok: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
