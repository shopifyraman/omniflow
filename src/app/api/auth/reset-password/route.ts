import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { UserModel } from '@/models';

export async function POST(req: Request) {
  try {
    const { token, newPassword } = await req.json();
    if (!token || !newPassword || String(newPassword).length < 6) {
      return NextResponse.json({ error: 'Valid token and password (min 6 chars) are required.' }, { status: 400 });
    }

    await connectDB();
    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');

    const user = await UserModel.findOne({
      resetTokenHash: tokenHash,
      resetTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return NextResponse.json({ error: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    await user.save();

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
