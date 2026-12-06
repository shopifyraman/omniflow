import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { notifyTeam } from '@/lib/nodd/notify';
import { AssetModel, EventModel } from '@/models';

const KINDS = ['approved', 'changes', 'rejected'] as const;

/** A signed-in client approves, asks for changes on, or rejects the latest version. */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('decide')) return fail('Your role can comment but not approve.', 403);

    const { id } = await context.params;
    const asset = await AssetModel.findOne({ _id: id, workspaceId: ctx.wsId });
    if (!asset || !ctx.canSee(asset.brandId)) return fail('Asset not found', 404);

    const { kind, note } = await req.json();
    if (!KINDS.includes(kind)) return fail('Invalid decision.', 400);
    const cleanNote = note ? String(note).slice(0, 2000) : undefined;

    const latest = asset.versions[asset.versions.length - 1];
    if (!latest) return fail('Nothing to decide on yet.', 400);
    latest.decision = { kind, by: ctx.member.name, byUserId: ctx.session.userId, at: new Date(), note: cleanNote };
    asset.status = kind;
    await asset.save();

    await EventModel.create({
      workspaceId: ctx.wsId,
      assetId: id,
      kind,
      actorId: ctx.session.userId,
      actorName: ctx.member.name,
      body: cleanNote ? `${kind} with note: “${cleanNote.slice(0, 60)}”` : kind,
    });

    const verb = kind === 'approved' ? 'approved ✅' : kind === 'rejected' ? 'rejected' : 'asked for changes on';
    await notifyTeam(
      req,
      asset,
      `${ctx.member.name} ${verb} ${asset.title}`,
      `${ctx.member.name} ${verb} “${asset.title}” (V${asset.versions.length})`,
      cleanNote ? `Note: “${cleanNote.slice(0, 400)}”` : 'No note was added.',
      ctx.session.userId,
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
