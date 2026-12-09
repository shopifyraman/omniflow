import type { Asset, Brand, Person } from './types';

const DAY = 86400000;

export const isFinished = (a: Asset) => a.status === 'approved' || a.status === 'rejected';
export const latest = (a: Asset) => a.versions[a.versions.length - 1];
export const assigneeOf = (a: Asset) => a.assigneeId || a.ownerId;

const today = () => new Date().toISOString().slice(0, 10);
export const isOverdue = (a: Asset) => !isFinished(a) && !!a.due && a.due < today();
export const isDueToday = (a: Asset) => !isFinished(a) && a.due === today();

function monthStart() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}
export const inThisMonth = (iso?: string) => !!iso && new Date(iso).getTime() >= monthStart();

/** When the final "approved" came in, if it did. */
export function approvedAt(a: Asset) {
  const d = latest(a)?.decision;
  return a.status === 'approved' && d?.kind === 'approved' ? d.at : undefined;
}

/** Days from first upload to approval. */
export function approvalDays(a: Asset) {
  const at = approvedAt(a);
  if (!at) return undefined;
  return Math.max(0, (new Date(at).getTime() - new Date(a.createdAt).getTime()) / DAY);
}

/** Hours the current version has waited for the client. */
export function waitingHours(a: Asset) {
  if (a.status !== 'in_review') return 0;
  return (Date.now() - new Date(latest(a).at).getTime()) / 3600000;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);

export interface Summary {
  thisMonth: number;
  waitingClient: number;
  waitingTeam: number;
  approvedThisMonth: number;
  overdue: number;
  /** average days to approval */
  avgApprovalDays?: number;
  /** average versions it took to get approved */
  avgRounds?: number;
  /** share of approved pieces approved on V1, 0..1 */
  firstTimeRate?: number;
}

export function summarize(assets: Asset[]): Summary {
  const approved = assets.filter((a) => a.status === 'approved');
  return {
    thisMonth: assets.filter((a) => inThisMonth(a.createdAt)).length,
    waitingClient: assets.filter((a) => a.status === 'in_review').length,
    waitingTeam: assets.filter((a) => a.status === 'changes').length,
    approvedThisMonth: approved.filter((a) => inThisMonth(approvedAt(a))).length,
    overdue: assets.filter(isOverdue).length,
    avgApprovalDays: avg(approved.map(approvalDays).filter((x): x is number => x !== undefined)),
    avgRounds: avg(approved.map((a) => a.versions.length)),
    firstTimeRate: approved.length ? approved.filter((a) => a.versions.length === 1).length / approved.length : undefined,
  };
}

export type Health = 'good' | 'slow' | 'late';
export const HEALTH: Record<Health, { label: string; dot: string; text: string }> = {
  good: { label: 'On track', dot: 'bg-go', text: 'text-go' },
  slow: { label: 'Slow replies', dot: 'bg-amber', text: 'text-[#8a5a00]' },
  late: { label: 'Overdue work', dot: 'bg-stop', text: 'text-stop' },
};

/** Red if anything is overdue, amber if the client has sat on something for 2+ days. */
export function brandHealth(brand: Brand, assets: Asset[]): Health {
  const mine = assets.filter((a) => a.brandId === brand.id);
  if (mine.some(isOverdue)) return 'late';
  if (mine.some((a) => waitingHours(a) >= 48)) return 'slow';
  return 'good';
}

export interface Workload {
  person: Person;
  open: number;
  overdue: number;
  toFix: number;
  approved: number;
  firstTimeRate?: number;
  avgApprovalDays?: number;
}

export function workload(person: Person, assets: Asset[]): Workload {
  const mine = assets.filter((a) => assigneeOf(a) === person.id);
  const s = summarize(mine);
  return {
    person,
    open: mine.filter((a) => !isFinished(a)).length,
    overdue: s.overdue,
    toFix: s.waitingTeam,
    approved: mine.filter((a) => a.status === 'approved').length,
    firstTimeRate: s.firstTimeRate,
    avgApprovalDays: s.avgApprovalDays,
  };
}

export const fmtDays = (d?: number) => (d === undefined ? '—' : d < 1 ? `${Math.max(1, Math.round(d * 24))}h` : `${d.toFixed(1)}d`);
export const fmtPct = (x?: number) => (x === undefined ? '—' : `${Math.round(x * 100)}%`);
export const fmtNum = (x?: number) => (x === undefined ? '—' : x.toFixed(1));
