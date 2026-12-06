import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { serializeAsset, serializeBrand, serializeComment, serializePerson } from '@/lib/nodd/server-helpers';
import { AssetModel, BrandModel, CommentModel, EventModel, WorkspaceModel } from '@/models';
import { notifyTeam } from '@/lib/nodd/notify';

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    await connectDB();

    const asset = await AssetModel.findOne({ shareToken: token }).lean();
    if (!asset) return NextResponse.json({ found: false });

    const [workspace, brand, comments] = await Promise.all([
      WorkspaceModel.findById(asset.workspaceId).lean(),
      BrandModel.findById(asset.brandId).lean(),
      CommentModel.find({ assetId: String(asset._id) }).sort({ createdAt: 1 }).lean(),
    ]);

    return NextResponse.json({
      found: true,
      // names and colours only: a public link must not reveal who works on which client
      members: (workspace?.members ?? []).map((m: unknown) => ({ ...serializePerson(m), brandIds: [], clientId: undefined })),
      brand: brand ? serializeBrand(brand) : { id: String(asset.brandId), name: 'Brand', color: '#7C3AED', tagline: '' },
      asset: serializeAsset(asset),
      comments: comments.map(serializeComment),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    await connectDB();

    const asset = await AssetModel.findOne({ shareToken: token });
    if (!asset) return NextResponse.json({ error: 'Invalid share link' }, { status: 404 });

    const body = await req.json();

    if (body.action === 'comment') {
      const { name, versionId, text, pin, time, parentId, isFix } = body;
      await CommentModel.create({
        workspaceId: asset.workspaceId,
        assetId: String(asset._id),
        versionId,
        authorId: null,
        authorName: name || 'Client',
        isClient: true,
        body: text,
        pinX: pin?.x ?? null,
        pinY: pin?.y ?? null,
        timeSec: time ?? null,
        parentId: parentId ?? null,
        isFix: Boolean(isFix),
        done: false,
      });

      if (!parentId) {
        await EventModel.create({
          workspaceId: asset.workspaceId,
          assetId: String(asset._id),
          kind: 'comment',
          actorId: null,
          actorName: name || 'Client',
          body: `${isFix ? 'asked for a fix' : 'commented'}: “${String(text).slice(0, 60)}”`,
        });
        const who = String(name || 'Client');
        await notifyTeam(
          req,
          asset,
          `${isFix ? 'Change requested' : 'New comment'} on ${asset.title}`,
          `${who} ${isFix ? 'asked for a change' : 'commented'} on “${asset.title}”`,
          `“${String(text).slice(0, 400)}”`,
        );
      }

      return NextResponse.json({ ok: true });
    }

    if (body.action === 'decide') {
      const { name, kind, note } = body;
      if (!['approved', 'changes', 'rejected'].includes(kind)) {
        return NextResponse.json({ error: 'Invalid decision' }, { status: 400 });
      }
      const latest = asset.versions[asset.versions.length - 1];
      if (latest) {
        latest.decision = {
          kind,
          by: name || 'Client',
          at: new Date(),
          note: note ?? undefined,
        };
      }
      asset.status = kind;
      await asset.save();

      await EventModel.create({
        workspaceId: asset.workspaceId,
        assetId: String(asset._id),
        kind,
        actorId: null,
        actorName: name || 'Client',
        body: note ? `${kind} with note: “${String(note).slice(0, 60)}”` : kind,
      });

      const who = String(name || 'Client');
      const verb = kind === 'approved' ? 'approved ✅' : kind === 'rejected' ? 'rejected' : 'asked for changes on';
      await notifyTeam(
        req,
        asset,
        `${who} ${verb} ${asset.title}`,
        `${who} ${verb} “${asset.title}” (V${asset.versions.length})`,
        note ? `Note: “${String(note).slice(0, 400)}”` : 'No note was added.',
      );

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
