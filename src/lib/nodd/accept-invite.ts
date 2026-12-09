import { BrandModel, WorkspaceModel } from '@/models';
import { pickMemberColor } from './server-helpers';
import { ROLE_LABEL, isClientRole, type MemberRole } from './roles';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Adds the signed-in account to the invite's team with the invite's role and clients.
 * Returns an error message and status, or null when it worked.
 */
export async function acceptInvite(session: { userId: string; email: string }, invite: any, name: unknown) {
  if (session.email.toLowerCase() !== invite.email) {
    return { error: `This invite is for ${invite.email}. Sign out and sign in with that email.`, status: 403 };
  }
  const myName = String(name || invite.name || session.email.split('@')[0]).trim().slice(0, 80);

  const other = await WorkspaceModel.findOne({ 'members.userId': session.userId }, { _id: 1 }).lean<{ _id: unknown }>();
  if (other && String(other._id) !== invite.workspaceId) return { error: 'This account is already in another team.', status: 409 };
  if (!other) {
    // keep only clients that still exist
    const brands = await BrandModel.find({ workspaceId: invite.workspaceId, _id: { $in: invite.brandIds } }, { _id: 1 }).lean();
    const brandIds = brands.map((b) => String(b._id));
    if (isClientRole(invite.role as MemberRole) && !brandIds.length) {
      return { error: 'The client for this invite was removed. Ask for a new invite.', status: 400 };
    }
    const ws = await WorkspaceModel.findById(invite.workspaceId);
    if (!ws) return { error: 'This team no longer exists.', status: 404 };
    ws.members.push({
      userId: session.userId,
      name: myName,
      title: ROLE_LABEL[invite.role as MemberRole],
      color: pickMemberColor(ws.members.length),
      role: invite.role,
      brandIds,
    });
    await ws.save();
  }
  invite.acceptedAt = new Date();
  await invite.save();
  return null;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
