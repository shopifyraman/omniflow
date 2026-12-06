import { UserModel, WorkspaceModel } from '@/models';
import { appUrl } from '@/lib/google';
import { noddEmail, sendMail } from '@/lib/mail';
import { canSeeBrand, isMemberRole, isTeamRole } from './roles';

interface AssetLike {
  _id: unknown;
  workspaceId: string;
  brandId: string;
}

/**
 * Emails the team members who work on this asset's client (and the owner).
 * Never throws: a failed email must not fail the request that caused it.
 */
export async function notifyTeam(req: Request, asset: AssetLike, subject: string, title: string, body: string, skipUserId?: string) {
  try {
    const ws = await WorkspaceModel.findById(asset.workspaceId).lean<{ members: { userId: string; role?: string; brandIds?: string[] }[] }>();
    const ids = (ws?.members ?? [])
      .filter((m) => isMemberRole(m.role) && isTeamRole(m.role) && canSeeBrand(m.role, m.brandIds, String(asset.brandId)))
      .map((m) => m.userId)
      .filter((id) => id !== skipUserId);
    if (!ids.length) return;
    const users = await UserModel.find({ _id: { $in: ids } }, { email: 1 }).lean<{ email: string }[]>();
    const { html, text } = noddEmail({ title, body, cta: 'Open in Nodd', url: `${appUrl(req)}/a/${String(asset._id)}` });
    await sendMail(users.map((u) => u.email), subject, html, text);
  } catch (err) {
    console.error('Team email failed:', err);
  }
}
