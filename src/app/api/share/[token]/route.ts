import { NextResponse } from 'next/server';
import { requireMember } from '@/lib/nodd/server-helpers';
import { AssetModel } from '@/models';

/**
 * A share link no longer opens without an account. The person signs in, and if they can see
 * that client the link resolves to the piece's review room (/a/<id>).
 */
export async function GET(_req: Request, context: { params: Promise<{ token: string }> }) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    const { token } = await context.params;
    const asset = await AssetModel.findOne({ shareToken: token, workspaceId: ctx.wsId }, { brandId: 1 }).lean<{ _id: unknown; brandId: string }>();
    if (!asset || (ctx.visible !== null && !ctx.visible.includes(String(asset.brandId)))) {
      return NextResponse.json({ found: false });
    }
    return NextResponse.json({ found: true, assetId: String(asset._id) });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
