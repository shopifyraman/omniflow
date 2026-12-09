'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Mail, Pencil, Plus, RotateCw, Trash2, UserPlus, X } from 'lucide-react';
import { useNodd } from '@/lib/nodd/store';
import { ROLE_HINT, ROLE_LABEL, can, invitableRoles, isClientRole, type MemberRole } from '@/lib/nodd/roles';
import { PageHead } from './Shell';
import { Avatar, Btn, Field, Modal, inputCls } from './ui';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  title: string;
  color: string;
  phone: string;
  skills: string;
  brandIds: string[];
  joinedAt: string | null;
}
interface Invite {
  id: string;
  email: string;
  name: string;
  role: MemberRole;
  brandIds: string[];
  invitedByName: string;
  expiresAt: string;
}
export interface BrandLite {
  id: string;
  name: string;
  color: string;
}
export interface TeamData {
  me: { id: string; role: MemberRole };
  members: TeamMember[];
  invites: Invite[];
  brands: BrandLite[];
}

export async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

const ROLE_CHIP: Record<MemberRole, string> = {
  owner: 'bg-ink text-lime',
  manager: 'bg-violet/15 text-violet',
  employee: 'bg-ink/8 text-ink-2',
  client: 'bg-coral/15 text-[#b23a1f]',
  client_viewer: 'bg-amber/15 text-[#8a5a00]',
};

export function RoleChip({ role }: { role: MemberRole }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ROLE_CHIP[role]}`}>{ROLE_LABEL[role]}</span>;
}

export function Team() {
  const { workspace, refresh, renameTeam } = useNodd();
  const [renaming, setRenaming] = useState(false);
  const [data, setData] = useState<TeamData | null>(null);
  const [err, setErr] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await call<TeamData>('/api/team'));
    } catch (x) {
      setErr((x as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return (
      <div className="pb-16">
        <PageHead kicker={workspace?.name} title="Team" />
        <p className="px-6 text-sm text-mute md:px-10">{err || 'Loading…'}</p>
      </div>
    );
  }

  const myRole = data.me.role;
  const isOwner = can(myRole, 'manageMembers');
  const brandName = (id: string) => data.brands.find((b) => b.id === id);
  const team = data.members.filter((m) => !isClientRole(m.role));
  const clients = data.members.filter((m) => isClientRole(m.role));

  const remove = async (m: TeamMember) => {
    if (!confirm(`Remove ${m.name} from the team? Their uploads and comments stay.`)) return;
    try {
      await call(`/api/team/${m.id}`, { method: 'DELETE' });
      await Promise.all([load(), refresh()]);
    } catch (x) {
      alert((x as Error).message);
    }
  };

  const cancelInvite = async (i: Invite) => {
    try {
      await call(`/api/invites/${i.id}`, { method: 'DELETE' });
      await load();
    } catch (x) {
      alert((x as Error).message);
    }
  };

  const resend = async (i: Invite) => {
    try {
      const r = await call<{ link: string; emailed: boolean }>('/api/invites', {
        method: 'POST',
        body: JSON.stringify({ email: i.email, name: i.name, role: i.role, brandIds: i.brandIds }),
      });
      await navigator.clipboard.writeText(r.link).catch(() => {});
      alert(r.emailed ? `New invite emailed to ${i.email}. The link is also copied.` : 'New invite link copied. Send it on WhatsApp or email.');
      await load();
    } catch (x) {
      alert((x as Error).message);
    }
  };

  const section = (title: string, hint: string, rows: TeamMember[]) => (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <span className="font-mono text-sm text-mute">{rows.length}</span>
        <span className="hidden text-sm text-mute md:inline">— {hint}</span>
      </div>
      <div className="overflow-hidden rounded-3xl border border-line bg-card">
        {rows.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5 last:border-b-0">
            <Avatar name={m.name} color={m.color} size={36} />
            <div className="min-w-[180px] flex-1">
              <p className="flex items-center gap-2 font-semibold">
                {isClientRole(myRole) ? m.name : (
                  <Link href={`/team/${m.id}`} className="hover:underline">
                    {m.name}
                  </Link>
                )}
                {m.id === data.me.id && <span className="text-xs font-normal text-mute">(you)</span>}
              </p>
              <p className="text-xs text-mute">
                {m.email}
                {m.title && !isClientRole(m.role) ? ` · ${m.title}` : ''}
              </p>
            </div>
            <RoleChip role={m.role} />
            <div className="flex min-w-[160px] flex-[1.2] flex-wrap gap-1.5">
              {m.role === 'owner' ? (
                <span className="text-xs text-mute">All clients</span>
              ) : m.brandIds.length ? (
                m.brandIds.map((id) => {
                  const b = brandName(id);
                  return b ? (
                    <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">
                      <span className="size-2 rounded-full" style={{ background: b.color }} /> {b.name}
                    </span>
                  ) : null;
                })
              ) : (
                <span className="text-xs font-semibold text-coral">No clients assigned</span>
              )}
            </div>
            {isOwner && m.id !== data.me.id && (
              <div className="flex gap-1">
                <button onClick={() => setEditing(m)} className="rounded-lg p-2 text-mute hover:bg-ink/5 hover:text-ink" aria-label={`Edit ${m.name}`}>
                  <Pencil className="size-4" />
                </button>
                <button onClick={() => remove(m)} className="rounded-lg p-2 text-mute hover:bg-stop/10 hover:text-stop" aria-label={`Remove ${m.name}`}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        ))}
        {!rows.length && <p className="px-5 py-6 text-sm text-mute">Nobody here yet.</p>}
      </div>
    </section>
  );

  return (
    <div className="pb-16">
      <PageHead
        kicker={
          isOwner ? (
            <button onClick={() => setRenaming(true)} className="inline-flex items-center gap-1.5 uppercase hover:text-ink" title="Rename your team">
              {workspace?.name} <Pencil className="size-3" />
            </button>
          ) : (
            workspace?.name
          )
        }
        title="Team"
        right={
          can(myRole, 'invite') && (
            <Btn variant="lime" onClick={() => setInviteOpen(true)}>
              <UserPlus className="size-4" /> {isClientRole(myRole) ? 'Invite a colleague' : 'Invite people'}
            </Btn>
          )
        }
      />

      <div className="space-y-10 px-6 md:px-10">
        {isOwner && workspace?.joinCode && <JoinCode code={workspace.joinCode} />}
        {!isClientRole(myRole) && section('Your team', 'owner, managers and employees', team)}
        {section(isClientRole(myRole) ? 'People on your account' : 'Clients', 'people who review and approve', isClientRole(myRole) ? data.members : clients)}

        {can(myRole, 'invite') && data.invites.length > 0 && (
          <section>
            <div className="mb-3 flex items-baseline gap-3">
              <h2 className="font-display text-xl font-bold">Waiting to join</h2>
              <span className="font-mono text-sm text-mute">{data.invites.length}</span>
            </div>
            <div className="overflow-hidden rounded-3xl border border-dashed border-line bg-card/60">
              {data.invites.map((i) => (
                <div key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
                  <span className="grid size-9 place-items-center rounded-full bg-paper">
                    <Mail className="size-4 text-mute" />
                  </span>
                  <div className="min-w-[180px] flex-1">
                    <p className="font-semibold">{i.name || i.email}</p>
                    <p className="text-xs text-mute">
                      {i.email} · invited by {i.invitedByName} · expires {new Date(i.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </p>
                  </div>
                  <RoleChip role={i.role} />
                  <span className="text-xs text-mute">{i.brandIds.map((id) => brandName(id)?.name).filter(Boolean).join(', ')}</span>
                  <div className="flex gap-1">
                    <button onClick={() => resend(i)} className="rounded-lg p-2 text-mute hover:bg-ink/5 hover:text-ink" title="Send a new link" aria-label="Resend invite">
                      <RotateCw className="size-4" />
                    </button>
                    <button onClick={() => cancelInvite(i)} className="rounded-lg p-2 text-mute hover:bg-stop/10 hover:text-stop" title="Cancel invite" aria-label="Cancel invite">
                      <X className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {renaming && workspace && (
        <RenameTeamDialog
          current={workspace.name}
          onClose={() => setRenaming(false)}
          onSave={async (n) => {
            await renameTeam(n);
            setRenaming(false);
          }}
        />
      )}
      {inviteOpen && <InviteDialog myRole={myRole} brands={data.brands} onClose={() => setInviteOpen(false)} onDone={load} />}
      {editing && (
        <EditMemberDialog
          member={editing}
          brands={data.brands}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await Promise.all([load(), refresh()]);
          }}
        />
      )}
    </div>
  );
}

function RolePicker({ roles, value, onChange }: { roles: MemberRole[]; value: MemberRole; onChange: (r: MemberRole) => void }) {
  return (
    <div className="grid gap-2">
      {roles.map((r) => (
        <button
          type="button"
          key={r}
          onClick={() => onChange(r)}
          className={`flex items-start gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
            value === r ? 'border-ink bg-ink/[0.03]' : 'border-line hover:border-ink/30'
          }`}
        >
          <span className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border ${value === r ? 'border-ink bg-ink' : 'border-line'}`}>
            {value === r && <span className="size-1.5 rounded-full bg-lime" />}
          </span>
          <span>
            <span className="block text-sm font-semibold">{ROLE_LABEL[r]}</span>
            <span className="block text-xs text-mute">{ROLE_HINT[r]}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function BrandPicker({ brands, value, onChange }: { brands: BrandLite[]; value: string[]; onChange: (ids: string[]) => void }) {
  if (!brands.length) return <p className="text-sm text-mute">No clients yet. Add a client on the Desk first.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {brands.map((b) => {
        const on = value.includes(b.id);
        return (
          <button
            type="button"
            key={b.id}
            onClick={() => onChange(on ? value.filter((x) => x !== b.id) : [...value, b.id])}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition ${
              on ? 'border-ink bg-ink text-paper' : 'border-line hover:border-ink/30'
            }`}
          >
            {on ? <Check className="size-3.5" /> : <span className="size-2 rounded-full" style={{ background: b.color }} />}
            {b.name}
          </button>
        );
      })}
    </div>
  );
}

function InviteDialog({ myRole, brands, onClose, onDone }: { myRole: MemberRole; brands: BrandLite[]; onClose: () => void; onDone: () => Promise<void> }) {
  const roles = invitableRoles(myRole);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<MemberRole>(roles.includes('employee') ? 'employee' : roles[0]);
  const [brandIds, setBrandIds] = useState<string[]>(isClientRole(myRole) ? brands.map((b) => b.id) : []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState<{ link: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const needsBrand = isClientRole(role);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (needsBrand && !brandIds.length) return setErr('Pick the client this person belongs to.');
    setBusy(true);
    try {
      const r = await call<{ link: string; emailed: boolean }>('/api/invites', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), name: name.trim(), role, brandIds }),
      });
      setResult(r);
      await onDone();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={result ? 'Invite ready' : 'Invite someone'} width="max-w-xl">
      {result ? (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            {result.emailed ? (
              <>
                We emailed the invite to <span className="font-semibold">{email}</span>. You can also send this link on WhatsApp:
              </>
            ) : (
              <>Email is not set up, so send this link yourself (WhatsApp works):</>
            )}
          </p>
          <button
            onClick={() => {
              navigator.clipboard.writeText(result.link);
              setCopied(true);
            }}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3 text-left font-mono text-xs break-all hover:bg-lime/40"
          >
            {result.link}
            {copied ? <Check className="size-4 shrink-0 text-go" /> : <Copy className="size-4 shrink-0 text-mute" />}
          </button>
          <p className="text-xs text-mute">The link works once and expires in 7 days. They must sign in with {email}.</p>
          <div className="flex justify-end gap-2">
            <Btn
              variant="line"
              onClick={() => {
                setResult(null);
                setEmail('');
                setName('');
                setCopied(false);
              }}
            >
              <Plus className="size-4" /> Invite another
            </Btn>
            <Btn variant="ink" onClick={onClose}>
              Done
            </Btn>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">
              <input type="email" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </Field>
            <Field label="Name (optional)">
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          {roles.length > 1 && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-2">Role</span>
              <RolePicker roles={roles} value={role} onChange={setRole} />
            </div>
          )}
          {!isClientRole(myRole) && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink-2">
                {needsBrand ? 'Their company (client)' : 'Clients they will work on'}
              </span>
              <BrandPicker brands={brands} value={brandIds} onChange={setBrandIds} />
            </div>
          )}
          {err && <p className="text-sm font-medium text-stop">{err}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Btn type="button" variant="line" onClick={onClose}>
              Cancel
            </Btn>
            <Btn type="submit" variant="ink" disabled={busy}>
              {busy ? 'Sending…' : 'Send invite'}
            </Btn>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function EditMemberDialog({ member, brands, onClose, onSaved }: { member: TeamMember; brands: BrandLite[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [role, setRole] = useState<MemberRole>(member.role);
  const [brandIds, setBrandIds] = useState<string[]>(member.brandIds);
  const [title, setTitle] = useState(member.title);
  const [phone, setPhone] = useState(member.phone);
  const [skills, setSkills] = useState(member.skills ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await call(`/api/team/${member.id}`, { method: 'PATCH', body: JSON.stringify({ role, brandIds, title, phone, skills }) });
      await onSaved();
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Edit ${member.name}`} width="max-w-xl">
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title">
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Video editor" />
          </Field>
          <Field label="Phone">
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91…" />
          </Field>
        </div>
        {!isClientRole(role) && (
          <Field label="Skills" hint="Comma separated: reels, motion graphics, copywriting…">
            <input className={inputCls} value={skills} onChange={(e) => setSkills(e.target.value)} />
          </Field>
        )}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-ink-2">Role</span>
          <RolePicker roles={['owner', 'manager', 'employee', 'client', 'client_viewer']} value={role} onChange={setRole} />
        </div>
        {role !== 'owner' && (
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">{isClientRole(role) ? 'Their company (client)' : 'Clients they work on'}</span>
            <BrandPicker brands={brands} value={brandIds} onChange={setBrandIds} />
          </div>
        )}
        {err && <p className="text-sm font-medium text-stop">{err}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Btn type="button" variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="ink" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

function RenameTeamDialog({ current, onClose, onSave }: { current: string; onClose: () => void; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <Modal open onClose={onClose} title="Rename your team">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr('');
          try {
            await onSave(name.trim());
          } catch (x) {
            setErr((x as Error).message);
            setBusy(false);
          }
        }}
      >
        <Field label="Agency / team name" hint="Everyone in the team and your clients see this name.">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
        {err && <p className="text-sm font-medium text-stop">{err}</p>}
        <div className="flex justify-end gap-2">
          <Btn type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn type="submit" variant="ink" disabled={busy || !name.trim()}>
            {busy ? 'Saving…' : 'Save'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

/** Owner only: a code teammates type after sign-up to join as employees (clients use invites). */
function JoinCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-line bg-card px-5 py-4">
      <div className="min-w-[220px] flex-1">
        <p className="font-semibold">Team join code</p>
        <p className="text-xs text-mute">
          Teammates sign up, pick “I work at an agency” and type this. They join as employees; then you assign their clients. Clients
          always come by invite.
        </p>
      </div>
      <button
        onClick={() => {
          navigator.clipboard.writeText(code);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="flex items-center gap-3 rounded-2xl bg-paper px-4 py-2.5 font-mono text-lg font-bold tracking-[0.2em] hover:bg-lime/40"
      >
        {code}
        {copied ? <Check className="size-4 text-go" /> : <Copy className="size-4 text-mute" />}
      </button>
    </section>
  );
}
