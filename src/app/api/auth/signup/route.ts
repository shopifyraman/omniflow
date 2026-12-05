import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { UserModel } from '@/models';
import { signSession, SESSION_COOKIE_OPTIONS } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
    if (!email || !password || String(password).length < 6) {
      return NextResponse.json({ error: 'Valid email and password (min 6 chars) are required.' }, { status: 400 });
    }

    await connectDB();
    const normalized = String(email).trim().toLowerCase();
    const existing = await UserModel.findOne({ email: normalized });
    if (existing) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await UserModel.create({ email: normalized, passwordHash });

    const token = await signSession({ userId: String(user._id), email: user.email });
    const res = NextResponse.json({ userId: String(user._id), email: user.email });
    res.cookies.set({ ...SESSION_COOKIE_OPTIONS, value: token });
    return res;
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
