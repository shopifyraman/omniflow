'use client';

import { create } from 'zustand';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Asset, Brand, Comment, FeedEvent, MediaKind, Person, Pin, Status, Version } from './types';

export interface NewVersionInput {
  kind: MediaKind;
  src: string;
  fileName?: string;
  note: string;
}

export type Phase = 'loading' | 'signed_out' | 'no_team' | 'ready' | 'guest' | 'guest_missing';

interface Workspace {
  id: string;
  name: string;
  joinCode: string;
}

interface State {
  phase: Phase;
  email: string | null;
  meId: string | null;
  workspace: Workspace | null;
  people: Person[];
  brands: Brand[];
  assets: Asset[];
  comments: Comment[];
  events: FeedEvent[];
  guest: { token: string; name: string } | null;

  init: () => void;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirm: boolean }>;
  signOut: () => Promise<void>;
  createTeam: (teamName: string, myName: string) => Promise<void>;
  joinTeam: (code: string, myName: string) => Promise<void>;

  createAsset: (
    input: Pick<Asset, 'title' | 'brandId' | 'format' | 'channel' | 'caption' | 'due'> & { version: NewVersionInput },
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
  }) => Promise<void>;
  toggleDone: (commentId: string, by: string) => Promise<void>;
  deleteComment: (commentId: string) => Promise<void>;
  decide: (assetId: string, kind: 'approved' | 'changes' | 'rejected', by: string, note?: string) => Promise<void>;
  share: (assetId: string, by: string) => Promise<string>;
  addBrand: (name: string, tagline: string) => Promise<void>;

  loadGuest: (token: string, name?: string) => Promise<void>;
}

// ---------- row → app shape ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
const toPerson = (m: any): Person => ({ id: m.user_id, name: m.name, role: 'team', title: m.title ?? '', color: m.color });
const toBrand = (b: any): Brand => ({ id: b.id, name: b.name, color: b.color, tagline: b.tagline ?? '' });
const toVersion = (v: any): Version => ({
  id: v.id,
  n: v.n,
  kind: v.kind,
  src: v.src,
  fileName: v.file_name ?? undefined,
  note: v.note,
  by: v.by_user ?? '',
  at: v.created_at,
  decision: v.decision_kind
    ? { kind: v.decision_kind, by: `guest:${v.decision_by}`, at: v.decision_at, note: v.decision_note ?? undefined }
    : undefined,
});
const toAsset = (a: any, versions: any[]): Asset => ({
  id: a.id,
  title: a.title,
  brandId: a.brand_id,
  format: a.format,
  channel: a.channel,
  caption: a.caption ?? '',
  status: a.status as Status,
  due: a.due ?? '',
  ownerId: a.owner_id ?? '',
  shareToken: a.share_token ?? undefined,
  createdAt: a.created_at,
  updatedAt: a.updated_at,
  versions: versions
    .filter((v) => v.asset_id === a.id)
    .sort((x, y) => x.n - y.n)
    .map(toVersion),
});
const toComment = (c: any): Comment => ({
  id: c.id,
  assetId: c.asset_id,
  versionId: c.version_id,
  by: c.author_id ?? `guest:${c.author_name}`,
  text: c.body,
  at: c.created_at,
  pin: c.pin_x != null && c.pin_y != null ? { x: c.pin_x, y: c.pin_y } : undefined,
  time: c.time_sec ?? undefined,
  parentId: c.parent_id ?? undefined,
  isFix: c.is_fix,
  done: c.done,
});
const toEvent = (e: any): FeedEvent => ({
  id: e.id,
  assetId: e.asset_id,
  kind: e.kind,
  by: e.actor_id ?? `guest:${e.actor_name}`,
  at: e.created_at,
  text: e.body,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

function must<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message);
  return r.data as NonNullable<T>;
}

const BRAND_COLORS = ['#7C3AED', '#059669', '#D97706', '#0891B2', '#BE123C', '#4F46E5', '#C2410C', '#2563EB'];

let started = false;
let channel: RealtimeChannel | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export const useNodd = create<State>()((set, get) => {
  const me = () => get().people.find((p) => p.id === get().meId);

  const log = async (assetId: string, kind: string, body: string) => {
    await supabase.from('events').insert({ asset_id: assetId, kind, actor_id: get().meId, actor_name: me()?.name ?? 'Team', body });
  };

  const listen = (workspaceId: string) => {
    if (channel) supabase.removeChannel(channel);
    const soon = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => get().refresh(), 250);
    };
    channel = supabase.channel(`ws-${workspaceId}`);
    for (const table of ['brands', 'assets', 'versions', 'comments', 'events']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `workspace_id=eq.${workspaceId}` }, soon);
    }
    channel.subscribe();
  };

  return {
    phase: 'loading',
    email: null,
    meId: null,
    workspace: null,
    people: [],
    brands: [],
    assets: [],
    comments: [],
    events: [],
    guest: null,

    init: () => {
      if (started) return;
      started = true;
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          if (channel) supabase.removeChannel(channel);
          channel = null;
          set({ phase: 'signed_out', meId: null, email: null, workspace: null, people: [], brands: [], assets: [], comments: [], events: [] });
          return;
        }
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          set({ meId: session.user.id, email: session.user.email ?? null });
          // never await Supabase calls inside this callback
          setTimeout(() => get().refresh(), 0);
        }
      });
    },

    refresh: async () => {
      const uid = get().meId;
      if (!uid) return;
      const mine = must(await supabase.from('members').select('workspace_id').eq('user_id', uid).order('created_at').limit(1));
      if (!mine.length) {
        set({ phase: 'no_team' });
        return;
      }
      const ws = mine[0].workspace_id as string;
      const [w, members, brands, assets, versions, comments, events] = await Promise.all([
        supabase.from('workspaces').select('*').eq('id', ws).single(),
        supabase.from('members').select('*').eq('workspace_id', ws).order('created_at'),
        supabase.from('brands').select('*').eq('workspace_id', ws).order('created_at'),
        supabase.from('assets').select('*').eq('workspace_id', ws).order('updated_at', { ascending: false }),
        supabase.from('versions').select('*').eq('workspace_id', ws),
        supabase.from('comments').select('*').eq('workspace_id', ws).order('created_at'),
        supabase.from('events').select('*').eq('workspace_id', ws).order('created_at', { ascending: false }).limit(200),
      ]);
      const vRows = must(versions);
      set({
        phase: 'ready',
        workspace: { id: ws, name: must(w).name, joinCode: must(w).join_code },
        people: must(members).map(toPerson),
        brands: must(brands).map(toBrand),
        assets: must(assets).map((a) => toAsset(a, vRows)),
        comments: must(comments).map(toComment),
        events: must(events).map(toEvent),
      });
      if (!channel) listen(ws);
    },

    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
    },

    signUp: async (email, password) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw new Error(error.message);
      return { needsConfirm: !data.session };
    },

    signOut: async () => {
      await supabase.auth.signOut();
    },

    createTeam: async (teamName, myName) => {
      must(await supabase.rpc('create_workspace', { p_name: teamName, p_member_name: myName }));
      await get().refresh();
    },

    joinTeam: async (code, myName) => {
      must(await supabase.rpc('join_workspace', { p_code: code, p_member_name: myName }));
      await get().refresh();
    },

    createAsset: async ({ version, ...a }) => {
      const row = must(
        await supabase
          .from('assets')
          .insert({
            brand_id: a.brandId,
            title: a.title,
            format: a.format,
            channel: a.channel,
            caption: a.caption,
            due: a.due || null,
            owner_id: get().meId,
          })
          .select('id')
          .single(),
      );
      must(
        await supabase.from('versions').insert({
          asset_id: row.id,
          n: 1,
          kind: version.kind,
          src: version.src,
          file_name: version.fileName ?? null,
          note: version.note,
          by_user: get().meId,
        }),
      );
      await log(row.id, 'created', 'uploaded V1');
      await get().refresh();
      return row.id as string;
    },

    addVersion: async (assetId, v) => {
      const a = get().assets.find((x) => x.id === assetId);
      if (!a) return;
      const last = a.versions[a.versions.length - 1];
      const fixes = get().comments.filter((c) => c.versionId === last.id && c.isFix);
      const done = fixes.filter((c) => c.done).length;
      const n = a.versions.length + 1;
      must(
        await supabase.from('versions').insert({
          asset_id: assetId,
          n,
          kind: v.kind,
          src: v.src,
          file_name: v.fileName ?? null,
          note: v.note,
          by_user: get().meId,
        }),
      );
      must(await supabase.from('assets').update({ status: 'in_review' }).eq('id', assetId));
      await log(assetId, 'version', `uploaded V${n}${fixes.length ? ` · fixed ${done} of ${fixes.length}` : ''}`);
      await get().refresh();
    },

    addComment: async (input) => {
      const g = get().guest;
      if (g) {
        must(
          await supabase.rpc('guest_comment', {
            p_token: g.token,
            p_name: g.name,
            p_version_id: input.versionId,
            p_body: input.text,
            p_pin_x: input.pin?.x ?? null,
            p_pin_y: input.pin?.y ?? null,
            p_time: input.time ?? null,
            p_parent: input.parentId ?? null,
            p_is_fix: input.isFix,
          }),
        );
        await get().loadGuest(g.token);
        return;
      }
      must(
        await supabase.from('comments').insert({
          asset_id: input.assetId,
          version_id: input.versionId,
          author_id: get().meId,
          author_name: me()?.name ?? 'Team',
          is_client: false,
          body: input.text,
          pin_x: input.pin?.x ?? null,
          pin_y: input.pin?.y ?? null,
          time_sec: input.time ?? null,
          parent_id: input.parentId ?? null,
          is_fix: input.isFix,
        }),
      );
      if (!input.parentId)
        await log(input.assetId, 'comment', `${input.isFix ? 'asked for a fix' : 'commented'}: “${input.text.slice(0, 60)}”`);
      await get().refresh();
    },

    toggleDone: async (commentId) => {
      const c = get().comments.find((x) => x.id === commentId);
      if (!c || get().guest) return;
      set((s) => ({ comments: s.comments.map((x) => (x.id === commentId ? { ...x, done: !x.done } : x)) })); // instant tick
      must(await supabase.from('comments').update({ done: !c.done }).eq('id', commentId));
      if (!c.done) await log(c.assetId, 'fixed', `marked fixed: “${c.text.slice(0, 50)}”`);
      await get().refresh();
    },

    deleteComment: async (commentId) => {
      if (get().guest) return;
      set((s) => ({ comments: s.comments.filter((x) => x.id !== commentId && x.parentId !== commentId) }));
      must(await supabase.from('comments').delete().eq('id', commentId));
    },

    decide: async (assetId, kind, _by, note) => {
      const g = get().guest;
      if (!g) return; // decisions come from the client side of a review link
      must(await supabase.rpc('guest_decide', { p_token: g.token, p_name: g.name, p_kind: kind, p_note: note ?? null }));
      await get().loadGuest(g.token);
    },

    share: async (assetId) => {
      const a = get().assets.find((x) => x.id === assetId);
      if (a?.shareToken) return a.shareToken;
      const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
      must(await supabase.from('assets').update({ share_token: token }).eq('id', assetId));
      await log(assetId, 'shared', 'created a client review link');
      await get().refresh();
      return token;
    },

    addBrand: async (name, tagline) => {
      const ws = get().workspace;
      if (!ws) return;
      must(
        await supabase
          .from('brands')
          .insert({ workspace_id: ws.id, name, tagline, color: BRAND_COLORS[get().brands.length % BRAND_COLORS.length] }),
      );
      await get().refresh();
    },

    loadGuest: async (token, name) => {
      const r = await supabase.rpc('get_review', { p_token: token });
      if (r.error) throw new Error(r.error.message);
      const data = r.data;
      if (!data) {
        set({ phase: 'guest_missing' });
        return;
      }
      set((s) => ({
        phase: 'guest',
        guest: { token, name: name ?? s.guest?.name ?? '' },
        people: data.members.map(toPerson),
        brands: [toBrand(data.brand)],
        assets: [toAsset(data.asset, data.versions)],
        comments: data.comments.map(toComment),
        events: [],
      }));
    },
  };
});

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

export function isClientSide(_people: Person[], by: string) {
  return by.startsWith('guest:');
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
