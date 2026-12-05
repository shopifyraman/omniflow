import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { UserModel } from '@/models';
import { signSession, SESSION_COOKIE_OPTIONS } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json();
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

    const token = await signSession({ userId: String(user._id), email: user.email });
    const res = NextResponse.json({ userId: String(user._id), email: user.email });
    res.cookies.set({ ...SESSION_COOKIE_OPTIONS, value: token });
    return res;
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
