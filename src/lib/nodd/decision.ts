import { EventModel } from '@/models';
import { REASONS } from './types';
import { membersOf, notify, teamOn } from './notify';

const KINDS = ['approved', 'changes', 'rejected'] as const;
export type DecisionKind = (typeof KINDS)[number];

/**
 * Checks a decision from the request body. Asking for changes or rejecting needs a reason:
 * at least one quick reason chip or a written note.
 */
export function readDecision(body: { kind?: unknown; note?: unknown; reasons?: unknown }) {
  const kind = body.kind as DecisionKind;
  if (!KINDS.includes(kind)) return { error: 'Invalid decision.' } as const;
  const note = body.note ? String(body.note).trim().slice(0, 2000) : '';
  const reasons = Array.isArray(body.reasons)
    ? [...new Set(body.reasons.map(String))].filter((r) => (REASONS as readonly string[]).includes(r))
    : [];
  if (kind !== 'approved' && !note && !reasons.length) {
    return { error: kind === 'rejected' ? 'Tell the team why you are rejecting it.' : 'Tell the team what to change.' } as const;
  }
  return { kind, note: note || undefined, reasons } as const;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Records the decision on the latest version, logs it and tells the team. */
export async function applyDecision(
  req: Request,
  asset: any,
  d: { kind: DecisionKind; note?: string; reasons: string[] },
  by: { name: string; userId: string | null },
) {
  const latest = asset.versions[asset.versions.length - 1];
  if (!latest) throw new Error('Nothing to decide on yet.');
  latest.decision = { kind: d.kind, by: by.name, byUserId: by.userId, at: new Date(), note: d.note, reasons: d.reasons };
  asset.status = d.kind;
  await asset.save();

  const why = [d.reasons.join(', '), d.note ? `“${d.note.slice(0, 60)}”` : ''].filter(Boolean).join(' · ');
  await EventModel.create({
    workspaceId: asset.workspaceId,
    assetId: String(asset._id),
    kind: d.kind,
    actorId: by.userId,
    actorName: by.name,
    body: why ? `${d.kind === 'changes' ? 'asked for changes' : d.kind} · ${why}` : d.kind,
  });

  const verb = d.kind === 'approved' ? 'approved ✅' : d.kind === 'rejected' ? 'rejected' : 'asked for changes on';
  const members = await membersOf(asset.workspaceId);
  await notify(req, {
    workspaceId: asset.workspaceId,
    userIds: teamOn(members, asset.brandId),
    type: 'decision',
    title: `${by.name} ${verb} “${asset.title}” (V${latest.n})`,
    body: [d.reasons.length ? `Reasons: ${d.reasons.join(', ')}` : '', d.note ? `Note: “${d.note.slice(0, 400)}”` : ''].filter(Boolean).join('\n') || 'No note was added.',
    link: `/a/${String(asset._id)}`,
    actorName: by.name,
    skipUserId: by.userId,
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */
