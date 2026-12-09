import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { CLIENT_EDITABLE, readBrandFields } from '@/lib/nodd/brand-fields';
import { isMemberRole } from '@/lib/nodd/roles';
import { AssetModel, BrandModel, BriefModel, WorkspaceModel } from '@/models';

/**
 * Update a client's profile.
 * Owner / manager (on that client): everything. The client themself: contacts and brand kit only.
 */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;

    const { id } = await context.params;
    const brand = await BrandModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!brand || !ctx.canSee(String(brand._id))) return fail('Client not found', 404);

    const full = ctx.can('manageBrands');
    if (!full && ctx.role !== 'client') return fail('You cannot edit this client.', 403);

    const r = readBrandFields(await req.json(), full ? undefined : CLIENT_EDITABLE);
    if (r.error) return fail(r.error, 400);
    const fields = r.fields!;

    if (fields.managerId !== undefined && fields.managerId !== '') {
      if (ctx.role !== 'owner') return fail('Only the owner picks the manager.', 403);
      const m = (ctx.workspace.members as { userId: string; role?: string }[]).find((x) => x.userId === fields.managerId);
      if (!m || !isMemberRole(m.role) || (m.role !== 'manager' && m.role !== 'owner')) return fail('Pick a manager from the team.', 400);
      // the manager works on this client
      await WorkspaceModel.updateOne(
        { _id: ctx.wsId, 'members.userId': m.userId },
        { $addToSet: { 'members.$.brandIds': String(brand._id) } },
      );
    }

    Object.assign(brand, fields);
    await brand.save();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

/**
 * Owner only: delete a client that has no work yet (for example one added by mistake).
 * A client with posts can't be deleted, only archived, so the approval history is kept.
 */
export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (ctx.role !== 'owner') return fail('Only the owner can delete a client.', 403);

    const { id } = await context.params;
    const brand = await BrandModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!brand) return fail('Client not found', 404);
    if (await AssetModel.exists({ workspaceId: ctx.wsId, brandId: id })) {
      return fail('This client has posts. Archive it instead, so the approval history is kept.', 409);
    }
    const ws = await WorkspaceModel.findById(ctx.wsId);
    const clientsOnIt = (ws?.members ?? []).filter(
      (m: { role?: string; brandIds?: string[] }) => (m.role === 'client' || m.role === 'client_viewer') && (m.brandIds ?? []).includes(id),
    );
    if (clientsOnIt.length) return fail('Remove this client’s people from the team first.', 409);

    await BriefModel.deleteMany({ workspaceId: ctx.wsId, brandId: id });
    await WorkspaceModel.updateOne({ _id: ctx.wsId }, { $pull: { 'members.$[].brandIds': id } });
    await BrandModel.deleteOne({ _id: id });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
