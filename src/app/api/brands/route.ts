import { NextResponse } from 'next/server';
import { fail, pickMemberColor, requireMember } from '@/lib/nodd/server-helpers';
import { BrandModel, WorkspaceModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('manageBrands')) return fail('Only the owner or a manager can add clients.', 403);

    const { name, tagline } = await req.json();
    if (!name || !String(name).trim()) return fail('Brand name is required.', 400);

    const count = await BrandModel.countDocuments({ workspaceId: ctx.wsId });
    const brand = await BrandModel.create({
      workspaceId: ctx.wsId,
      name: String(name).trim().slice(0, 80),
      tagline: String(tagline ?? '').trim().slice(0, 160),
      color: pickMemberColor(count),
    });

    // a manager who adds a client works on it
    if (ctx.role === 'manager') {
      await WorkspaceModel.updateOne(
        { _id: ctx.wsId, 'members.userId': ctx.session.userId },
        { $addToSet: { 'members.$.brandIds': String(brand._id) } },
      );
    }

    return NextResponse.json({ id: String(brand._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
