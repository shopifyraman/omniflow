import { NextResponse } from 'next/server';
import { pickMemberColor, requireUser } from '@/lib/nodd/server-helpers';
import { BrandModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { name, tagline } = await req.json();
    if (!name) return NextResponse.json({ error: 'Brand name is required.' }, { status: 400 });

    const wsId = String(ctx.workspace._id);
    const count = await BrandModel.countDocuments({ workspaceId: wsId });
    const brand = await BrandModel.create({
      workspaceId: wsId,
      name: String(name).trim(),
      tagline: String(tagline ?? '').trim(),
      color: pickMemberColor(count),
    });

    return NextResponse.json({ id: String(brand._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
