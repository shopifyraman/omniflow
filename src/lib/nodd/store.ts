'use client';

import { create } from 'zustand';
import type { Asset, Brand, Brief, Comment, FeedEvent, MediaKind, Person, Pin } from './types';

export interface NewVersionInput {
  kind: MediaKind;
  src: string;
  fileName?: string;
  note: string;
  /** start a new round on an approved (locked) piece */
  unlock?: boolean;
}

export type LoginSide = 'team' | 'client';

export type Phase = 'loading' | 'signed_out' | 'no_team' | 'ready' | 'guest' | 'guest_missing';

interface Workspace {
  id: string;
  name: string;
  joinCode: string;
}

export interface PendingInvite {
  id: string;
  teamName: string;
  roleLabel: string;
  role: string;
  invitedBy: string;
  name: string;
  brands: string[];
}

interface State {
  phase: Phase;
  pendingInvites: PendingInvite[];
  /** which login screen was used, so first-time setup can start on the right step */
  loginSide: LoginSide;
  email: string | null;
  meId: string | null;
  workspace: Workspace | null;
  people: Person[];
  brands: Brand[];
  assets: Asset[];
  comments: Comment[];
  events: FeedEvent[];
  briefs: Brief[];
  guest: { token: string; name: string } | null;

  init: () => () => void;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string, opts?: { side?: LoginSide; remember?: boolean }) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signOut: () => Promise<void>;
  createTeam: (teamName: string, myName: string) => Promise<void>;
  joinTeam: (code: string, myName: string) => Promise<void>;
  acceptPendingInvite: (id: string, myName: string) => Promise<void>;

  createAsset: (
    input: Pick<Asset, 'title' | 'brandId' | 'format' | 'channel' | 'caption' | 'due'> & { version: NewVersionInput; briefId?: string },
  ) => Promise<string>;
  addVersion: (assetId: string, v: NewVersionInput) => Promise<void>;
  addComment: (input: {
    assetId: string;
    versionId: string;
    by: string;
    text: string;
    pin?: Pin;
    time?: number;
    parentId?: string;
    isFix: boolean;
    internal?: boolean;
    onCaption?: boolean;
  }) => Promise<void>;
  toggleDone: (commentId: string, by: string) => Promise<void>;
  editComment: (commentId: string, text: string) => Promise<void>;
  react: (commentId: string, emoji: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  decide: (assetId: string, kind: 'approved' | 'changes' | 'rejected', by: string, note?: string, reasons?: string[]) => Promise<void>;
  share: (assetId: string, by: string) => Promise<string>;
  addBrand: (name: string, tagline: string, extra?: Partial<Brand>) => Promise<string>;
  updateBrand: (id: string, fields: Partial<Brand>) => Promise<void>;
  deleteBrand: (id: string) => Promise<void>;
  renameTeam: (name: string) => Promise<void>;
  updateAsset: (id: string, fields: Partial<Pick<Asset, 'title' | 'caption' | 'due' | 'assigneeId'>>) => Promise<void>;
  createBrief: (input: Partial<Brief> & { title: string; brandId: string }) => Promise<void>;
  updateBrief: (id: string, fields: Partial<Pick<Brief, 'status' | 'assigneeId' | 'title' | 'details' | 'due'>>) => Promise<void>;

  loadGuest: (token: string, name?: string) => Promise<void>;
}

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

let started = false;

export const useNodd = create<State>()((set, get) => ({
  phase: 'loading',
  pendingInvites: [],
  loginSide: 'team',
  email: null,
  meId: null,
  workspace: null,
  people: [],
  brands: [],
  assets: [],
  comments: [],
  events: [],
  briefs: [],
  guest: null,

  init: () => {
    if (!started) {
      started = true;
      void get().refresh();
    }
    return () => {};
  },

  refresh: async () => {
    const data = await api<{
      phase: Phase;
      meId?: string;
      email?: string;
      workspace?: Workspace;
      people?: Person[];
      brands?: Brand[];
      assets?: Asset[];
      comments?: Comment[];
      events?: FeedEvent[];
      briefs?: Brief[];
      invites?: PendingInvite[];
    }>('/api/auth/me');

    if (data.phase === 'signed_out') {
      set({ phase: 'signed_out', meId: null, email: null, workspace: null, people: [], brands: [], assets: [], comments: [], events: [], briefs: [] });
      return;
    }

    if (data.phase === 'no_team') {
      set({ phase: 'no_team', meId: data.meId ?? null, email: data.email ?? null, pendingInvites: data.invites ?? [] });
      return;
    }

    set({
      phase: 'ready',
      meId: data.meId ?? null,
      email: data.email ?? null,
      workspace: data.workspace ?? null,
      people: data.people ?? [],
      brands: data.brands ?? [],
      assets: data.assets ?? [],
      comments: data.comments ?? [],
      events: data.events ?? [],
      briefs: data.briefs ?? [],
    });
  },

  signIn: async (email, password, opts = {}) => {
    await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, as: opts.side, remember: opts.remember }),
    });
    if (opts.side) set({ loginSide: opts.side });
    await get().refresh();
  },

  signUp: async (email, password) => {
    await api('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    await get().refresh();
    return { needsConfirm: false };
  },

  signOut: async () => {
    await api('/api/auth/logout', { method: 'POST' });
    set({ phase: 'signed_out', meId: null, email: null, workspace: null, people: [], brands: [], assets: [], comments: [], events: [], briefs: [] });
  },

  createTeam: async (teamName, myName) => {
    await api('/api/workspace', {
      method: 'POST',
      body: JSON.stringify({ action: 'create', teamName, myName }),
    });
    await get().refresh();
  },

  joinTeam: async (code, myName) => {
    await api('/api/workspace', {
      method: 'POST',
      body: JSON.stringify({ action: 'join', code, myName }),
    });
    await get().refresh();
  },

  acceptPendingInvite: async (id, myName) => {
    await api(`/api/invites/${id}/accept`, { method: 'POST', body: JSON.stringify({ name: myName }) });
    await get().refresh();
  },

  createAsset: async (input) => {
    const res = await api<{ id: string }>('/api/assets', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await get().refresh();
    return res.id;
  },

  addVersion: async (assetId, v) => {
    await api(`/api/assets/${assetId}/versions`, {
      method: 'POST',
      body: JSON.stringify(v),
    });
    await get().refresh();
  },

  addComment: async (input) => {
    const g = get().guest;
    if (g) {
      await api(`/api/share/${g.token}`, {
        method: 'POST',
        body: JSON.stringify({
          action: 'comment',
          name: g.name,
          versionId: input.versionId,
          text: input.text,
          pin: input.pin,
          time: input.time,
          parentId: input.parentId,
          isFix: input.isFix,
          onCaption: input.onCaption,
        }),
      });
      await get().loadGuest(g.token);
      return;
    }
    await api('/api/comments', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await get().refresh();
  },

  toggleDone: async (commentId) => {
    const c = get().comments.find((x) => x.id === commentId);
    if (!c || get().guest) return;
    set((s) => ({ comments: s.comments.map((x) => (x.id === commentId ? { ...x, done: !x.done } : x)) }));
    await api(`/api/comments/${commentId}`, { method: 'PATCH', body: JSON.stringify({ action: 'toggle' }) });
    await get().refresh();
  },

  editComment: async (commentId, text) => {
    set((s) => ({ comments: s.comments.map((x) => (x.id === commentId ? { ...x, text, edited: true } : x)) }));
    await api(`/api/comments/${commentId}`, { method: 'PATCH', body: JSON.stringify({ action: 'edit', text }) });
    await get().refresh();
  },

  react: async (commentId, emoji) => {
    const me = get().meId;
    if (!me || get().guest) return;
    set((s) => ({
      comments: s.comments.map((x) => {
        if (x.id !== commentId) return x;
        const has = x.reactions.some((r) => r.emoji === emoji && r.by === me);
        return { ...x, reactions: has ? x.reactions.filter((r) => !(r.emoji === emoji && r.by === me)) : [...x.reactions, { emoji, by: me }] };
      }),
    }));
    await api(`/api/comments/${commentId}`, { method: 'PATCH', body: JSON.stringify({ action: 'react', emoji }) });
  },

  deleteComment: async (commentId) => {
    if (get().guest) return;
    set((s) => ({ comments: s.comments.filter((x) => x.id !== commentId && x.parentId !== commentId) }));
    await api(`/api/comments/${commentId}`, { method: 'DELETE' });
  },

  decide: async (assetId, kind, _by, note, reasons) => {
    const g = get().guest;
    if (g) {
      await api(`/api/share/${g.token}`, {
        method: 'POST',
        body: JSON.stringify({ action: 'decide', name: g.name, kind, note, reasons }),
      });
      await get().loadGuest(g.token);
      return;
    }
    // a signed-in client
    await api(`/api/assets/${assetId}/decision`, {
      method: 'POST',
      body: JSON.stringify({ kind, note, reasons }),
    });
    await get().refresh();
  },

  share: async (assetId) => {
    const a = get().assets.find((x) => x.id === assetId);
    if (a?.shareToken) return a.shareToken;
    const res = await api<{ token: string }>(`/api/assets/${assetId}/share`, { method: 'POST' });
    await get().refresh();
    return res.token;
  },

  addBrand: async (name, tagline, extra) => {
    const res = await api<{ id: string }>('/api/brands', {
      method: 'POST',
      body: JSON.stringify({ ...extra, name, tagline }),
    });
    await get().refresh();
    return res.id;
  },

  updateBrand: async (id, fields) => {
    await api(`/api/brands/${id}`, { method: 'PATCH', body: JSON.stringify(fields) });
    await get().refresh();
  },

  deleteBrand: async (id) => {
    await api(`/api/brands/${id}`, { method: 'DELETE' });
    await get().refresh();
  },

  renameTeam: async (name) => {
    await api('/api/workspace', { method: 'PATCH', body: JSON.stringify({ name }) });
    await get().refresh();
  },

  updateAsset: async (id, fields) => {
    await api(`/api/assets/${id}`, { method: 'PATCH', body: JSON.stringify(fields) });
    await get().refresh();
  },

  createBrief: async (input) => {
    await api('/api/briefs', { method: 'POST', body: JSON.stringify(input) });
    await get().refresh();
  },

  updateBrief: async (id, fields) => {
    await api(`/api/briefs/${id}`, { method: 'PATCH', body: JSON.stringify(fields) });
    await get().refresh();
  },

  loadGuest: async (token, name) => {
    const data = await api<{
      found: boolean;
      members?: Person[];
      brand?: Brand;
      asset?: Asset;
      comments?: Comment[];
    }>(`/api/share/${token}`);
    if (!data.found || !data.asset || !data.brand) {
      set({ phase: 'guest_missing' });
      return;
    }
    set((s) => ({
      phase: 'guest',
      guest: { token, name: name ?? s.guest?.name ?? '' },
      people: data.members ?? [],
      brands: [data.brand!],
      assets: [data.asset!],
      comments: data.comments ?? [],
      events: [],
      briefs: [],
    }));
  },
}));

// ---------- helpers ----------

export function personName(people: Person[], by: string) {
  if (by.startsWith('guest:')) return by.slice(6);
  return people.find((p) => p.id === by)?.name ?? 'Teammate';
}

const GUEST_COLORS = ['#C2410C', '#2563EB', '#DB2777', '#059669', '#9333EA'];
export function personColor(people: Person[], by: string) {
  const p = people.find((x) => x.id === by);
  if (p) return p.color;
  let h = 0;
  for (const ch of by) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return GUEST_COLORS[Math.abs(h) % GUEST_COLORS.length];
}

export function isClientSide(people: Person[], by: string) {
  return by.startsWith('guest:') || people.find((p) => p.id === by)?.role === 'client';
}

export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function dueLabel(due: string) {
  if (!due) return { text: 'no date', late: false };
  const d = new Date(due + 'T23:59:59');
  const days = Math.ceil((d.getTime() - Date.now()) / 86400000);
  if (days < 0) return { text: `${-days}d overdue`, late: true };
  if (days === 0) return { text: 'due today', late: true };
  if (days === 1) return { text: 'due tomorrow', late: false };
  return { text: `due in ${days}d`, late: false };
}

export function fmtTime(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
