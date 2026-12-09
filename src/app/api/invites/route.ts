import { NextResponse } from 'next/server';
import { fail, requireMember } from '@/lib/nodd/server-helpers';
import { INVITE_DAYS, isEmail, newInviteToken } from '@/lib/nodd/invites';
import { ROLE_LABEL, invitableRoles, isClientRole, isMemberRole } from '@/lib/nodd/roles';
import { appUrl } from '@/lib/google';
import { mailEnabled, noddEmail, sendMail } from '@/lib/mail';
import { APP_NAME } from '@/lib/brand';
import { BrandModel, InviteModel, UserModel } from '@/models';

/** Invite someone by email with a role and the clients they may see. */
export async function POST(req: Request) {
  try {
    const ctx = await requireMember();
    if (ctx instanceof NextResponse) return ctx;
    if (!ctx.can('invite')) return fail('Your role cannot invite people.', 403);

    const body = await req.json();
    const email = String(body.email ?? '').trim().toLowerCase();
    const name = String(body.name ?? '').trim().slice(0, 80);
    const role = body.role;
    if (!isEmail(email)) return fail('Enter a valid email address.', 400);
    if (!isMemberRole(role) || !invitableRoles(ctx.role).includes(role)) return fail('You cannot give that role.', 403);

    // clients: the invited person may only get clients the inviter can see
    let brandIds: string[] = Array.isArray(body.brandIds) ? [...new Set(body.brandIds.map(String))] as string[] : [];
    if (ctx.role === 'client') brandIds = brandIds.length ? brandIds : ctx.brandIds;
    if (brandIds.some((b) => !ctx.canSee(b))) return fail('You can only share clients you work on.', 403);
    const found = await BrandModel.countDocuments({ workspaceId: ctx.wsId, _id: { $in: brandIds } });
    if (found !== brandIds.length) return fail('One of the clients was not found.', 400);
    if (isClientRole(role) && brandIds.length === 0) return fail('Pick the client this person belongs to.', 400);

    // already in this team?
    const user = await UserModel.findOne({ email }, { _id: 1 }).lean<{ _id: unknown }>();
    if (user && ctx.workspace.members.some((m: { userId: string }) => m.userId === String(user._id))) {
      return fail('This person is already in the team.', 409);
    }

    // one open invite per email: a new one replaces the old link
    await InviteModel.deleteMany({ workspaceId: ctx.wsId, email, acceptedAt: null });
    const { raw, hash } = newInviteToken();
    const invite = await InviteModel.create({
      workspaceId: ctx.wsId,
      email,
      name,
      role,
      brandIds,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
      invitedBy: ctx.session.userId,
      invitedByName: ctx.member.name,
    });

    const link = `${appUrl(req)}/invite/${raw}`;
    let emailed = false;
    if (mailEnabled()) {
      try {
        const brands = await BrandModel.find({ _id: { $in: brandIds } }, { name: 1 }).lean<{ name: string }[]>();
        const forWhat = brands.length ? ` for ${brands.map((b) => b.name).join(', ')}` : '';
        const { html, text } = noddEmail({
          title: `${ctx.member.name} invited you to ${ctx.workspace.name}`,
          body: `You're invited as ${ROLE_LABEL[role]}${forWhat} on ${APP_NAME}, where the team shares work and you can comment and approve in one place. The link works for ${INVITE_DAYS} days.`,
          cta: 'Accept invite',
          url: link,
        });
        await sendMail(email, `You're invited to ${ctx.workspace.name} on ${APP_NAME}`, html, text);
        emailed = true;
      } catch (err) {
        console.error('Invite email failed:', err);
      }
    }

    // the link is returned too, so it can be sent on WhatsApp if the email does not arrive
    return NextResponse.json({ id: String(invite._id), link, emailed });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
