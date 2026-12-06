import type { MemberRole } from './roles';

export type Role = 'team' | 'client';

export interface Person {
  id: string;
  name: string;
  /** which side of the review this person is on */
  role: Role;
  /** their exact role in the team */
  access: MemberRole;
  /** clients (brands) they work on or belong to */
  brandIds: string[];
  title: string;
  clientId?: string; // set for client-side people
  color: string;
}

export interface Brand {
  id: string;
  name: string;
  color: string;
  tagline: string;
}

export type Status = 'in_review' | 'changes' | 'approved' | 'rejected';

export type MediaKind = 'image' | 'video';

export interface Decision {
  kind: 'approved' | 'changes' | 'rejected';
  by: string; // person id or guest name
  at: string;
  note?: string;
}

export interface Version {
  id: string;
  n: number;
  kind: MediaKind;
  /** http(s) URL, or "idb:<key>" for a file kept in this browser's IndexedDB */
  src: string;
  fileName?: string;
  note: string;
  by: string;
  at: string;
  decision?: Decision;
}

export interface Pin {
  x: number; // 0..1 across the media
  y: number; // 0..1 down the media
}

export interface Comment {
  id: string;
  assetId: string;
  versionId: string;
  by: string; // person id, or "guest:<name>"
  text: string;
  at: string;
  pin?: Pin;
  time?: number; // seconds into a video
  parentId?: string;
  /** true when this is a change the team must make (shows on the fix list) */
  isFix: boolean;
  done: boolean;
}

export type EventKind =
  | 'created'
  | 'version'
  | 'comment'
  | 'approved'
  | 'changes'
  | 'rejected'
  | 'shared'
  | 'fixed';

export interface FeedEvent {
  id: string;
  assetId: string;
  kind: EventKind;
  by: string;
  at: string;
  text: string;
}

export const FORMATS = ['Reel', 'Post', 'Story', 'Carousel', 'Ad', 'Thumbnail', 'Banner'] as const;
export const CHANNELS = ['Instagram', 'YouTube', 'Facebook', 'LinkedIn', 'X', 'Website', 'Print'] as const;

export interface Asset {
  id: string;
  title: string;
  brandId: string;
  format: (typeof FORMATS)[number];
  channel: (typeof CHANNELS)[number];
  caption: string;
  status: Status;
  due: string; // yyyy-mm-dd
  ownerId: string;
  versions: Version[];
  shareToken?: string;
  createdAt: string;
  updatedAt: string;
}
