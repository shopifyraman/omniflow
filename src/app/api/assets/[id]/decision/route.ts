import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { applyDecision, readDecision } from '@/lib/nodd/decision';
import { AssetModel } from '@/models';

/** A signed-in client approves, asks for changes on, or rejects the latest version. */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('decide')) return fail('Your role can comment but not approve.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);
    if (!asset.versions.length) return fail('Nothing to decide on yet.', 400);

    const d = readDecision(await req.json());
    if ('error' in d) return fail(d.error!, 400);
    await applyDecision(req, asset, d, { name: ctx.member.name, userId: ctx.session.userId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
