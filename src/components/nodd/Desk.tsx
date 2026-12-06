"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, Inbox, Plus, Sparkles, UsersRound } from "lucide-react";
import { ago, personColor, personName, useNodd } from "@/lib/nodd/store";
import { can } from "@/lib/nodd/roles";
import type { Asset } from "@/lib/nodd/types";
import { AssetCard, useVisibleAssets } from "./AssetCard";
import { PageHead } from "./Shell";
import { Avatar, Btn, Field, Modal, inputCls } from "./ui";

function greet() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function Desk() {
  const { people, meId, brands, events, addBrand, workspace } = useNodd();
  const me = people.find((p) => p.id === meId)!;
  const assets = useVisibleAssets();
  const isClient = me.role === "client";
  const noClientsYet =
    !isClient && me.access !== "owner" && brands.length === 0;
  const [newBrand, setNewBrand] = useState(false);

  const waiting = assets.filter((a) => a.status === "in_review");
  const changes = assets.filter((a) => a.status === "changes");
  const done = assets.filter(
    (a) => a.status === "approved" || a.status === "rejected",
  );
  const ids = new Set(assets.map((a) => a.id));
  const feed = events.filter((e) => ids.has(e.assetId)).slice(0, 14);

  const lanes: { title: string; hint: string; items: Asset[]; tone: string }[] =
    isClient
      ? [
          {
            title: "Waiting for your nod",
            hint: "Watch, mark what to change, then approve or send back.",
            items: waiting,
            tone: "bg-amber",
          },
          {
            title: "Being fixed by the team",
            hint: "You asked for changes — the next version will land here.",
            items: changes,
            tone: "bg-coral",
          },
          {
            title: "Done",
            hint: "Approved or rejected.",
            items: done,
            tone: "bg-go",
          },
        ]
      : [
          {
            title: "Needs your fixes",
            hint: "Client asked for changes. Tick the fix list, upload the next version.",
            items: changes,
            tone: "bg-coral",
          },
          {
            title: "Waiting on client",
            hint: "Shared and waiting for a nod.",
            items: waiting,
            tone: "bg-amber",
          },
          {
            title: "Done",
            hint: "Approved or rejected.",
            items: done,
            tone: "bg-go",
          },
        ];

  return (
    <div className="pb-16">
      <PageHead
        kicker={workspace?.name ?? "Team desk"}
        title={
          <>
            {greet()}, {me.name.split(" ")[0]}.
          </>
        }
        right={
          <div className="flex gap-2">
            <Stat
              n={waiting.length}
              label={isClient ? "to review" : "with client"}
              tone="bg-amber"
            />
            <Stat
              n={changes.length}
              label={isClient ? "being fixed" : "to fix"}
              tone="bg-coral"
            />
            <Stat
              n={done.filter((a) => a.status === "approved").length}
              label="approved"
              tone="bg-go"
            />
          </div>
        }
      />

      {noClientsYet && (
        <div className="mx-6 mb-8 rounded-3xl border border-amber/40 bg-amber/10 px-5 py-4 text-sm md:mx-10">
          <span className="font-semibold">No clients assigned to you yet.</span>{" "}
          Ask the owner to add you to a client on the Team page. Work for that
          client will show up here.
        </div>
      )}

      <div className="grid gap-10 px-6 md:px-10 xl:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          {lanes.map((lane) => (
            <section key={lane.title}>
              <div className="mb-4 flex items-baseline gap-3">
                <span className={`size-2.5 rounded-full ${lane.tone}`} />
                <h2 className="font-display text-xl font-bold">{lane.title}</h2>
                <span className="font-mono text-sm text-mute">
                  {lane.items.length}
                </span>
                <span className="hidden text-sm text-mute md:inline">
                  — {lane.hint}
                </span>
              </div>
              {lane.items.length ? (
                <div className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
                  {lane.items.map((a) => (
                    <AssetCard key={a.id} asset={a} />
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-3xl border border-dashed border-line px-5 py-6 text-sm text-mute">
                  <Inbox className="size-5" /> Nothing here right now.
                </div>
              )}
            </section>
          ))}
        </div>

        <aside className="space-y-8">
          <section className="rounded-3xl border border-line bg-card p-5">
            <h3 className="mb-4 font-display text-lg font-bold">
              What happened
            </h3>
            <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[13px] before:w-px before:bg-line">
              {feed.map((e) => {
                const a = assets.find((x) => x.id === e.assetId);
                return (
                  <li key={e.id} className="relative flex gap-3">
                    <Avatar
                      name={personName(people, e.by)}
                      color={personColor(people, e.by)}
                      size={27}
                      ring
                    />
                    <div className="min-w-0 text-sm">
                      <p>
                        <span className="font-semibold">
                          {personName(people, e.by).split(" ")[0]}
                        </span>{" "}
                        {e.text}
                      </p>
                      <Link
                        href={`/a/${e.assetId}`}
                        className="block truncate text-xs text-mute hover:text-ink hover:underline"
                      >
                        {a?.title} · {ago(e.at)}
                      </Link>
                    </div>
                  </li>
                );
              })}
              {!feed.length && (
                <li className="text-sm text-mute">Quiet so far.</li>
              )}
            </ol>
          </section>

          {!isClient && (
            <section className="rounded-3xl border border-line bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Clients</h3>
                {can(me.access, "manageBrands") && (
                  <button
                    onClick={() => setNewBrand(true)}
                    className="rounded-lg p-1 text-mute hover:bg-ink/5 hover:text-ink"
                    aria-label="Add client"
                  >
                    <Plus className="size-4" />
                  </button>
                )}
              </div>
              <ul className="space-y-3">
                {brands.map((b) => {
                  const mine = assets.filter((a) => a.brandId === b.id);
                  const ok = mine.filter((a) => a.status === "approved").length;
                  return (
                    <li key={b.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-semibold">
                          <span
                            className="size-2.5 rounded-full"
                            style={{ background: b.color }}
                          />{" "}
                          {b.name}
                        </span>
                        <span className="font-mono text-xs text-mute">
                          {ok}/{mine.length}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/8">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${mine.length ? (ok / mine.length) * 100 : 0}%`,
                            background: b.color,
                          }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {workspace && can(me.access, "invite") && (
            <InviteCard
              code={workspace.joinCode}
              count={people.length}
              isClient={isClient}
            />
          )}

          <Link
            href="/guide"
            className="flex items-start gap-3 rounded-3xl bg-ink p-5 text-paper transition hover:bg-ink-2"
          >
            <Sparkles className="mt-0.5 size-5 shrink-0 text-lime" />
            <span className="text-sm">
              <span className="block font-semibold">New here?</span>
              <span className="text-paper/70">
                See the 5-step flow and everything Nodd can do.
              </span>
            </span>
          </Link>
        </aside>
      </div>

      <NewBrandDialog
        open={newBrand}
        onClose={() => setNewBrand(false)}
        onAdd={addBrand}
      />
    </div>
  );
}

function Stat({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className="min-w-[92px] rounded-2xl border border-line bg-card px-4 py-2.5">
      <div className="flex items-center gap-2">
        <span className={`size-2 rounded-full ${tone}`} />
        <span className="font-display text-2xl font-extrabold">{n}</span>
      </div>
      <p className="text-xs text-mute">{label}</p>
    </div>
  );
}

function InviteCard({
  code,
  count,
  isClient,
}: {
  code: string;
  count: number;
  isClient: boolean;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <div className="mb-1 flex items-center gap-2">
        <UsersRound className="size-4 text-violet" />
        <h3 className="font-display text-lg font-bold">
          {isClient ? "Invite a colleague" : "Invite people"}
        </h3>
        <span className="ml-auto font-mono text-xs text-mute">
          {count} people
        </span>
      </div>
      <p className="mb-3 text-sm text-mute">
        {isClient
          ? "Add someone from your company to review with you."
          : "Invite employees, managers and clients by email, each with the right access."}
      </p>
      <Link
        href="/team"
        className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:bg-ink-2"
      >
        <Plus className="size-4" /> Invite by email
      </Link>
      {code && (
        <p className="mb-2 text-xs text-mute">
          Or teammates can join as employees with this code (you assign their
          clients after):
        </p>
      )}
      {code && (
        <button
          onClick={() => {
            navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="flex w-full items-center justify-between rounded-2xl bg-paper px-4 py-3 font-mono text-lg font-bold tracking-[0.2em] hover:bg-lime/40"
        >
          {code}
          {copied ? (
            <Check className="size-4 text-go" />
          ) : (
            <Copy className="size-4 text-mute" />
          )}
        </button>
      )}
    </section>
  );
}

function NewBrandDialog({
  open,
  onClose,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (n: string, t: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="Add a client">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onAdd(name.trim(), tag.trim());
          setName("");
          setTag("");
          onClose();
        }}
      >
        <Field label="Brand name">
          <input
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
        </Field>
        <Field label="One-line description">
          <input
            className={inputCls}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="Bakery · 3 outlets"
          />
        </Field>
        <div className="flex justify-end">
          <Btn type="submit" variant="lime">
            Add client
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
