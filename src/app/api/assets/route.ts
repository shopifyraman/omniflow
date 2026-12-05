import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/nodd/server-helpers';
import { AssetModel, EventModel } from '@/models';

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    if (!ctx?.workspace) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { title, brandId, format, channel, caption, due, version } = await req.json();
    const wsId = String(ctx.workspace._id);
    const me = ctx.workspace.members.find((m: { userId: string }) => m.userId === ctx.session.userId);

    const asset = await AssetModel.create({
      workspaceId: wsId,
      brandId,
      title,
      format,
      channel,
      caption: caption ?? '',
      due: due ?? '',
      ownerId: ctx.session.userId,
      status: 'in_review',
      versions: [
        {
          n: 1,
          kind: version.kind,
          src: version.src,
          fileName: version.fileName ?? undefined,
          note: version.note ?? '',
          by: ctx.session.userId,
        },
      ],
    });

    await EventModel.create({
      workspaceId: wsId,
      assetId: String(asset._id),
      kind: 'created',
      actorId: ctx.session.userId,
      actorName: me?.name ?? 'Team',
      body: 'uploaded V1',
    });

    return NextResponse.json({ id: String(asset._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
