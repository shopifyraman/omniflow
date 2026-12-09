import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { serializeAsset, serializeBrand, serializeComment, serializePerson } from '@/lib/nodd/server-helpers';
import { applyDecision, readDecision } from '@/lib/nodd/decision';
import { membersOf, notify, teamOn } from '@/lib/nodd/notify';
import { AssetModel, BrandModel, CommentModel, EventModel, WorkspaceModel } from '@/models';

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await context.params;
    await connectDB();

    const asset = await AssetModel.findOne({ shareToken: token }).lean();
    if (!asset) return NextResponse.json({ found: false });

    const [workspace, brand, comments] = await Promise.all([
      WorkspaceModel.findById(asset.workspaceId).lean(),
      BrandModel.findById(asset.brandId).lean(),
      // internal team notes never leave the team
      CommentModel.find({ assetId: String(asset._id), internal: { $ne: true } }).sort({ createdAt: 1 }).lean(),
    ]);

    return NextResponse.json({
      found: true,
      // names and colours only: a public link must not reveal who works on which client
      members: (workspace?.members ?? []).map((m: unknown) => ({ ...serializePerson(m), brandIds: [], clientId: undefined })),
      brand: brand
        ? { ...serializeBrand(brand, true), contactName: '', contactEmail: '', phone: '', managerId: '' }
        : { id: String(asset.brandId), name: 'Brand', color: '#7C3AED', tagline: '' },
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
    if (!asset) return fail('Invalid share link', 404);

    const body = await req.json();
    const who = String(body.name || 'Client').trim().slice(0, 60) || 'Client';

    if (body.action === 'comment') {
      const { versionId, pin, time, parentId, isFix, onCaption } = body;
      const text = String(body.text ?? '').trim();
      if (!text) return fail('Write a comment first.', 400);
      if (!asset.versions.some((v: { _id: unknown }) => String(v._id) === String(versionId))) return fail('Version not found', 404);
      if (parentId && !(await CommentModel.exists({ _id: parentId, assetId: String(asset._id), internal: { $ne: true } }))) {
        return fail('Comment not found', 404);
      }

      await CommentModel.create({
        workspaceId: asset.workspaceId,
        assetId: String(asset._id),
        versionId: String(versionId),
        authorId: null,
        authorName: who,
        isClient: true,
        body: text.slice(0, 4000),
        pinX: typeof pin?.x === 'number' ? pin.x : null,
        pinY: typeof pin?.y === 'number' ? pin.y : null,
        timeSec: typeof time === 'number' ? time : null,
        parentId: parentId ?? null,
        isFix: parentId ? false : Boolean(isFix),
        onCaption: !parentId && Boolean(onCaption),
        done: false,
      });

      if (!parentId) {
        await EventModel.create({
          workspaceId: asset.workspaceId,
          assetId: String(asset._id),
          kind: 'comment',
          actorId: null,
          actorName: who,
          body: `${isFix ? 'asked for a fix' : 'commented'}: “${text.slice(0, 60)}”`,
        });
      }
      const members = await membersOf(asset.workspaceId);
      await notify(req, {
        workspaceId: asset.workspaceId,
        userIds: parentId ? [asset.assigneeId || asset.ownerId] : teamOn(members, asset.brandId),
        type: 'comment',
        title: `${who} ${parentId ? 'replied' : isFix ? 'asked for a change' : 'commented'} on “${asset.title}”`,
        body: `“${text.slice(0, 400)}”`,
        link: `/a/${String(asset._id)}`,
        actorName: who,
      });

      return NextResponse.json({ ok: true });
    }

    if (body.action === 'decide') {
      const d = readDecision(body);
      if ('error' in d) return fail(d.error!, 400);
      if (!asset.versions.length) return fail('Nothing to decide on yet.', 400);
      await applyDecision(req, asset, d, { name: who, userId: null });
      return NextResponse.json({ ok: true });
    }

    return fail('Invalid action', 400);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
