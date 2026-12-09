import { NextResponse } from 'next/server';
import { fail, pickMemberColor, requireMember } from '@/lib/nodd/server-helpers';
import { readBrandFields } from '@/lib/nodd/brand-fields';
import { BrandModel, WorkspaceModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('manageBrands')) return fail('Only the owner or a manager can add clients.', 403);

    const body = await req.json();
    if (!body.name || !String(body.name).trim()) return fail('Brand name is required.', 400);
    const r = readBrandFields(body);
    if (r.error) return fail(r.error, 400);
    const { managerId, ...fields } = r.fields!;

    const count = await BrandModel.countDocuments({ workspaceId: ctx.wsId });
    const brand = await BrandModel.create({
      workspaceId: ctx.wsId,
      color: pickMemberColor(count),
      ...fields,
      managerId: ctx.role === 'manager' ? ctx.session.userId : String(managerId ?? ''),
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
