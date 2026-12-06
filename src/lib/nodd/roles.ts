// Roles and what each one may do. Shared by the API (which enforces it) and the UI (which hides buttons).

export const MEMBER_ROLES = ['owner', 'manager', 'employee', 'client', 'client_viewer'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const ROLE_LABEL: Record<MemberRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  employee: 'Employee',
  client: 'Client',
  client_viewer: 'Client viewer',
};

export const ROLE_HINT: Record<MemberRole, string> = {
  owner: 'Everything, including people and settings',
  manager: 'Runs the clients assigned to them and their team',
  employee: 'Uploads work for the clients assigned to them',
  client: 'Reviews and approves work for their brand',
  client_viewer: 'Sees and comments on their brand, cannot approve',
};

export function isMemberRole(x: unknown): x is MemberRole {
  return typeof x === 'string' && (MEMBER_ROLES as readonly string[]).includes(x);
}

export const isTeamRole = (r: MemberRole) => r === 'owner' || r === 'manager' || r === 'employee';
export const isClientRole = (r: MemberRole) => r === 'client' || r === 'client_viewer';

export type Action =
  | 'upload' // create pieces and new versions
  | 'share' // make a public client link
  | 'tickFix' // mark a requested change as fixed
  | 'decide' // approve / request changes / reject
  | 'manageBrands' // add clients (brands)
  | 'invite' // invite people
  | 'manageMembers'; // change roles, assignments, remove people

const RULES: Record<Action, MemberRole[]> = {
  upload: ['owner', 'manager', 'employee'],
  share: ['owner', 'manager', 'employee'],
  tickFix: ['owner', 'manager', 'employee'],
  decide: ['client'],
  manageBrands: ['owner', 'manager'],
  invite: ['owner', 'manager', 'client'],
  manageMembers: ['owner'],
};

export function can(role: MemberRole, action: Action) {
  return RULES[action].includes(role);
}

/** Which roles a person may hand out in an invite. */
export function invitableRoles(role: MemberRole): MemberRole[] {
  if (role === 'owner') return ['manager', 'employee', 'client', 'client_viewer'];
  if (role === 'manager') return ['employee', 'client', 'client_viewer'];
  if (role === 'client') return ['client', 'client_viewer'];
  return [];
}

/** null = every brand (owner). Otherwise only the listed brand ids. */
export function visibleBrandIds(role: MemberRole, brandIds: string[] | undefined): string[] | null {
  return role === 'owner' ? null : (brandIds ?? []);
}

export function canSeeBrand(role: MemberRole, brandIds: string[] | undefined, brandId: string) {
  const ids = visibleBrandIds(role, brandIds);
  return ids === null || ids.includes(String(brandId));
}
