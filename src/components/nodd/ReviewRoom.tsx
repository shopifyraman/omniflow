'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Circle,
  CircleCheck,
  Columns2,
  Copy,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  Pause,
  Pencil,
  Play,
  Reply,
  Send,
  Share2,
  SmilePlus,
  StickyNote,
  ThumbsUp,
  Trash2,
  Type,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ago, fmtTime, isClientSide, personColor, personName, useNodd } from '@/lib/nodd/store';
import { REACTIONS, REASONS, type Comment, type Person, type Pin } from '@/lib/nodd/types';
import { can, isTeamRole } from '@/lib/nodd/roles';
import { BrandMark } from './Logo';
import { StageMedia, useResolved } from './Media';
import { UploadDialog } from './UploadDialog';
import { Avatar, Btn, Modal, StatusPill, inputCls } from './ui';

const QUICK = ['Make the logo bigger', 'Change this text', 'Trim this part', 'Change the music', 'Colour looks off', 'Looks great 👌'];

type DecisionKind = 'approved' | 'changes' | 'rejected';

/**
 * The review room. `actor` is who is acting: a signed-in person id, or "guest:<name>"
 * when opened through a client share link.
 */
export function ReviewRoom({ assetId, actor, guest = false }: { assetId: string; actor: string; guest?: boolean }) {
  const { assets, brands, people, comments, addComment, toggleDone, deleteComment, decide, editComment, react, updateAsset } = useNodd();
  const asset = assets.find((a) => a.id === assetId);

  const [vIdx, setVIdx] = useState<number | null>(null); // null = latest
  const [compare, setCompare] = useState(false);
  const [draftPin, setDraftPin] = useState<Pin | null>(null);
  const [draftTime, setDraftTime] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [isFix, setIsFix] = useState(isClientSide(people, actor));
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | 'fixes'>('all');
  const [decision, setDecision] = useState<DecisionKind | null>(null);
  const [share, setShare] = useState(false);
  const [upload, setUpload] = useState(false);
  const [unlock, setUnlock] = useState(false);
  const [internal, setInternal] = useState(false);
  const [onCaption, setOnCaption] = useState(false);
  const [err, setErr] = useState('');

  // video state
  const video = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  const actorIsTeam = !isClientSide(people, actor);
  const me = people.find((p) => p.id === actor);
  // share-link guests decide; signed-in clients too, but not client viewers
  const canDecide = guest || (me?.access === 'client' && !!asset && me.brandIds.includes(asset.brandId));
  const isManager = !!me && can(me.access, 'manageBrands');
  // who may tick a change as fixed / resolve a comment: the team, or the comment's author
  const canResolve = (c: Comment) => (actorIsTeam && !guest) || c.by === actor;
  // people who can be @mentioned in a comment that the client can see / an internal one
  const mentionable = (inner: boolean) =>
    people.filter(
      (p) =>
        p.id !== actor &&
        !!asset &&
        (isTeamRole(p.access) ? p.access === 'owner' || p.brandIds.includes(asset.brandId) : !inner && p.brandIds.includes(asset.brandId)),
    );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.code === 'Space' && video.current) {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // switch version and reset what belonged to the old one
  const goTo = (i: number | null) => {
    setVIdx(i);
    setDraftPin(null);
    setDraftTime(null);
    setT(0);
    setPlaying(false);
  };

  const vComments = useMemo(() => {
    if (!asset) return [];
    const v = asset.versions[vIdx ?? asset.versions.length - 1];
    return comments.filter((c) => c.versionId === v.id);
  }, [asset, comments, vIdx]);

  if (!asset) {
    return (
      <div className="grid min-h-screen place-items-center bg-stage text-white/70">
        <div className="text-center">
          <p className="font-display text-2xl font-bold text-white">This piece was not found.</p>
          <p className="mt-2 text-sm">It may have been removed, or it lives in another browser.</p>
          {!guest && (
            <Link href="/" className="mt-6 inline-block text-lime underline">
              Back to desk
            </Link>
          )}
        </div>
      </div>
    );
  }

  const latestIdx = asset.versions.length - 1;
  const idx = vIdx ?? latestIdx;
  const v = asset.versions[idx];
  const prev = idx > 0 ? asset.versions[idx - 1] : null;
  const isLatest = idx === latestIdx;
  const brand = brands.find((b) => b.id === asset.brandId);

  const roots = vComments
    .filter((c) => !c.parentId)
    .sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || a.at.localeCompare(b.at));
  // numbers follow posting order so they never shift when a new comment arrives
  const numberOf = new Map([...roots].sort((a, b) => a.at.localeCompare(b.at)).map((c, i) => [c.id, i + 1]));
  const fixes = roots.filter((c) => c.isFix);
  const fixesDone = fixes.filter((c) => c.done).length;
  const shown = tab === 'fixes' ? fixes : roots;
  // the previous version's change requests: the checklist this version should have fixed
  const carried = prev ? comments.filter((c) => c.versionId === prev.id && c.isFix && !c.parentId) : [];
  const carriedDone = carried.filter((c) => c.done).length;
  const locked = asset.status === 'approved' && isLatest;
  const assignee = asset.assigneeId || asset.ownerId;

  const visiblePins = roots.filter(
    (c) => c.pin && (v.kind === 'image' || c.time == null || Math.abs((c.time ?? 0) - t) < 1.6 || (!playing && hot === c.id)),
  );

  function togglePlay() {
    const el = video.current;
    if (!el) return;
    if (el.paused) {
      el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  }

  function seek(sec: number) {
    if (video.current) {
      video.current.currentTime = sec;
      setT(sec);
    }
  }

  function dropPin(e: React.MouseEvent<HTMLDivElement>) {
    if (!isLatest || compare) return;
    const r = e.currentTarget.getBoundingClientRect();
    const pin = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    if (video.current) {
      video.current.pause();
      setPlaying(false);
      setDraftTime(video.current.currentTime);
    }
    setDraftPin(pin);
    setReplyTo(null);
    setTimeout(() => box.current?.focus(), 0);
  }

  function post(e?: React.FormEvent) {
    e?.preventDefault();
    if (!text.trim()) return;
    const time = replyTo || onCaption ? undefined : (draftTime ?? (v.kind === 'video' && t > 0 ? t : undefined));
    setErr('');
    addComment({
      assetId: asset!.id,
      versionId: v.id,
      by: actor,
      text: text.trim(),
      pin: replyTo || onCaption ? undefined : (draftPin ?? undefined),
      time,
      parentId: replyTo ?? undefined,
      isFix: replyTo ? false : isFix,
      internal: !replyTo && internal && actorIsTeam && !guest,
      onCaption: !replyTo && onCaption,
    }).catch((x) => setErr((x as Error).message));
    setText('');
    setDraftPin(null);
    setDraftTime(null);
    setReplyTo(null);
    setOnCaption(false);
  }

  function openUpload() {
    if (locked) {
      if (!confirm('This piece is approved and locked. Start a new round with a new version anyway? The client will need to approve again.')) return;
      setUnlock(true);
    } else setUnlock(false);
    setUpload(true);
  }

  // @mention autocomplete: the word being typed right before the cursor
  const mentionQuery = (() => {
    const m = /(^|\s)@([^@\n]{0,24})$/.exec(text);
    return m ? m[2].toLowerCase() : null;
  })();
  const replyingInternal = replyTo ? Boolean(roots.find((c) => c.id === replyTo)?.internal) : internal;
  const mentionHits =
    mentionQuery === null ? [] : mentionable(replyingInternal).filter((p) => p.name.toLowerCase().startsWith(mentionQuery)).slice(0, 5);
  const insertMention = (p: Person) => {
    setText(text.replace(/@([^@\n]{0,24})$/, `@${p.name} `));
    box.current?.focus();
  };

  return (
    <div className="flex h-screen flex-col bg-stage text-white">
      {/* ---------- top bar ---------- */}
      <header className="flex flex-wrap items-center gap-3 border-b border-white/8 px-4 py-3">
        {guest ? (
          <BrandMark size={30} className="rounded-lg bg-paper p-0.5" />
        ) : (
          <Link href="/" className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Back">
            <ArrowLeft className="size-5" />
          </Link>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-white/50">
            <span className="size-2 rounded-full" style={{ background: brand?.color }} />
            {brand?.name} · {asset.format} · {asset.channel}
          </div>
          <h1 className="truncate font-display text-lg font-bold">{asset.title}</h1>
        </div>
        <StatusPill status={asset.status} />
        {locked && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-0.5 text-[11px] font-semibold text-white/70" title="Approved versions can’t change">
            <Lock className="size-3" /> Locked
          </span>
        )}
        {!guest && actorIsTeam && (
          <label className="hidden items-center gap-1.5 text-xs text-white/50 md:flex">
            <Avatar name={personName(people, assignee)} color={personColor(people, assignee)} size={20} />
            {isManager ? (
              <select
                value={assignee}
                onChange={(e) => updateAsset(asset.id, { assigneeId: e.target.value }).catch((x) => alert((x as Error).message))}
                className="rounded-lg bg-white/6 px-1.5 py-1 text-xs text-white outline-none"
                aria-label="Assigned to"
              >
                {people
                  .filter((p) => isTeamRole(p.access) && (p.access === 'owner' || p.brandIds.includes(asset.brandId)))
                  .map((p) => (
                    <option key={p.id} value={p.id} className="text-ink">
                      {p.name}
                    </option>
                  ))}
              </select>
            ) : (
              <span>{personName(people, assignee)}</span>
            )}
          </label>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* versions */}
          <div className="flex rounded-xl bg-white/6 p-1">
            {asset.versions.map((ver, i) => (
              <button
                key={ver.id}
                onClick={() => goTo(i === latestIdx ? null : i)}
                className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold transition ${
                  i === idx ? 'bg-lime text-ink' : 'text-white/60 hover:text-white'
                }`}
                title={ver.note}
              >
                V{ver.n}
              </button>
            ))}
          </div>
          {asset.versions.length > 1 && idx > 0 && (
            <button
              onClick={() => setCompare(!compare)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                compare ? 'bg-violet text-white' : 'bg-white/6 text-white/70 hover:text-white'
              }`}
            >
              <Columns2 className="size-4" /> Compare V{prev!.n}
            </button>
          )}
          {actorIsTeam && !guest && (
            <>
              <button
                onClick={() => setShare(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/6 px-3 py-1.5 text-xs font-semibold text-white/80 hover:text-white"
              >
                <Share2 className="size-4" /> Share with client
              </button>
              <button
                onClick={openUpload}
                className="inline-flex items-center gap-1.5 rounded-xl bg-lime px-3 py-1.5 text-xs font-bold text-ink hover:brightness-95"
              >
                {locked ? <Lock className="size-4" /> : <Upload className="size-4" />} Upload V{asset.versions.length + 1}
              </button>
            </>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* ---------- stage ---------- */}
        <section className="flex min-h-0 flex-1 flex-col">
          {!isLatest && (
            <div className="flex items-center justify-center gap-3 bg-amber/15 px-4 py-2 text-xs text-amber">
              Viewing an older version (V{v.n}). Comments are closed here.
              <button onClick={() => goTo(null)} className="font-bold underline">
                Go to latest
              </button>
            </div>
          )}

          <div className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden p-4 md:p-8">
            {compare && prev ? (
              <Compare a={prev} b={v} />
            ) : (
              <div className={`relative ${isLatest ? 'cursor-crosshair' : ''}`} onClick={dropPin}>
                <StageMedia
                  key={v.id}
                  ref={video}
                  src={v.src}
                  kind={v.kind}
                  onTime={setT}
                  onDuration={setDur}
                />
                {/* pins */}
                {visiblePins.map((c) => (
                  <button
                    key={c.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setHot(c.id);
                      document.getElementById(`c-${c.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    onMouseEnter={() => setHot(c.id)}
                    onMouseLeave={() => setHot(null)}
                    className={`absolute -translate-x-1/2 -translate-y-full transition ${hot === c.id ? 'z-10 scale-125' : ''}`}
                    style={{ left: `${c.pin!.x * 100}%`, top: `${c.pin!.y * 100}%` }}
                    aria-label={`Comment ${numberOf.get(c.id)}`}
                  >
                    <PinBadge n={numberOf.get(c.id)!} done={c.done} fix={c.isFix} />
                  </button>
                ))}
                {draftPin && (
                  <span
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
                    style={{ left: `${draftPin.x * 100}%`, top: `${draftPin.y * 100}%` }}
                  >
                    <span className="absolute -inset-2 animate-ping-slow rounded-full bg-lime/40" />
                    <PinBadge n={roots.length + 1} draft />
                  </span>
                )}
              </div>
            )}
          </div>

          {/* video controls + comment markers */}
          {v.kind === 'video' && !compare && (
            <div className="flex items-center gap-3 border-t border-white/8 px-4 py-3">
              <button onClick={togglePlay} className="grid size-9 place-items-center rounded-full bg-white text-ink" aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
              </button>
              <span className="w-24 font-mono text-xs text-white/70">
                {fmtTime(t)} / {fmtTime(dur)}
              </span>
              <div
                className="relative h-8 flex-1 cursor-pointer"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  seek(((e.clientX - r.left) / r.width) * (dur || 0));
                }}
              >
                <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/15" />
                <div className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-lime" style={{ width: `${dur ? (t / dur) * 100 : 0}%` }} />
                {dur > 0 &&
                  roots
                    .filter((c) => c.time != null)
                    .map((c) => (
                      <button
                        key={c.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          seek(c.time!);
                          setHot(c.id);
                        }}
                        title={`${fmtTime(c.time!)} · ${c.text}`}
                        className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-stage transition hover:scale-150 ${
                          c.done ? 'bg-go' : c.isFix ? 'bg-coral' : 'bg-violet'
                        }`}
                        style={{ left: `${(c.time! / dur) * 100}%` }}
                      />
                    ))}
              </div>
              <button
                onClick={() => {
                  if (video.current) video.current.muted = !muted;
                  setMuted(!muted);
                }}
                className="rounded-lg p-2 text-white/60 hover:text-white"
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            </div>
          )}

          {/* version note */}
          <div className="flex items-center gap-2 border-t border-white/8 px-4 py-2.5 text-xs text-white/55">
            <Avatar name={personName(people, v.by)} color={personColor(people, v.by)} size={20} />
            <span>
              <span className="font-semibold text-white/80">V{v.n}</span> by {personName(people, v.by)} · {ago(v.at)} — {v.note}
            </span>
            {isLatest && <span className="ml-auto hidden text-white/40 md:inline">Click anywhere on the {v.kind} to pin a note</span>}
          </div>
        </section>

        {/* ---------- panel ---------- */}
        <aside className="flex max-h-[60vh] w-full shrink-0 flex-col bg-paper text-ink lg:max-h-none lg:w-[420px]">
          {/* decision */}
          <div className="border-b border-line p-4">
            {v.decision ? (
              <DecisionNote decision={v.decision} people={people} />
            ) : isLatest && canDecide ? (
              <div>
                <p className="mb-2 text-sm font-semibold">Your call on V{v.n}</p>
                <div className="grid grid-cols-3 gap-2">
                  <Btn variant="go" onClick={() => setDecision('approved')} className="px-2">
                    <ThumbsUp className="size-4" /> Approve
                  </Btn>
                  <Btn variant="coral" onClick={() => setDecision('changes')} className="px-2">
                    <Layers className="size-4" /> Changes
                  </Btn>
                  <Btn variant="stop" onClick={() => setDecision('rejected')} className="px-2">
                    <X className="size-4" /> Reject
                  </Btn>
                </div>
              </div>
            ) : (
              <p className="text-sm text-mute">
                {isLatest ? 'Waiting for the client’s approval on this version.' : 'No decision was recorded on this version.'}
              </p>
            )}
            {asset.caption && (
              <div className="mt-3 rounded-2xl border border-line bg-card p-3 text-sm">
                <div className="mb-1 flex items-center">
                  <p className="text-[11px] font-semibold tracking-wider text-mute uppercase">Caption</p>
                  {isLatest && (
                    <button
                      onClick={() => {
                        setOnCaption(true);
                        setReplyTo(null);
                        setDraftPin(null);
                        setDraftTime(null);
                        box.current?.focus();
                      }}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-violet hover:underline"
                    >
                      <Type className="size-3" /> Comment on caption
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-line text-ink-2">{asset.caption}</p>
              </div>
            )}
          </div>

          {/* tabs */}
          <div className="flex items-center gap-1 border-b border-line px-4 pt-3">
            {(
              [
                ['all', `Comments ${roots.length}`],
                ['fixes', `Fix list ${fixesDone}/${fixes.length}${isLatest && carried.length ? ` · V${prev!.n} ${carriedDone}/${carried.length}` : ''}`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`-mb-px border-b-2 px-3 pb-2.5 text-sm font-semibold transition ${tab === k ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
            {fixes.length > 0 && (
              <div className="ml-auto mb-2 h-1.5 w-20 overflow-hidden rounded-full bg-ink/10">
                <div className="h-full bg-go transition-all" style={{ width: `${(fixesDone / fixes.length) * 100}%` }} />
              </div>
            )}
          </div>

          {/* thread */}
          <div className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {tab === 'fixes' && isLatest && carried.length > 0 && (
              <div className="rounded-2xl border border-dashed border-line bg-card/70 p-3">
                <p className="mb-2 text-xs font-semibold text-ink-2">
                  Asked on V{prev!.n} · {carriedDone}/{carried.length} fixed in this version
                </p>
                <ul className="space-y-1.5">
                  {carried.map((c) => (
                    <li key={c.id}>
                      <button
                        disabled={!canResolve(c)}
                        onClick={() => toggleDone(c.id, actor)}
                        className="flex w-full items-start gap-2 rounded-lg text-left text-sm enabled:hover:bg-ink/4"
                      >
                        {c.done ? <CircleCheck className="mt-0.5 size-4 shrink-0 text-go" /> : <Circle className="mt-0.5 size-4 shrink-0 text-coral" />}
                        <span className={c.done ? 'text-mute line-through' : ''}>
                          {c.text} <span className="text-xs text-mute no-underline">· {personName(people, c.by)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {shown.map((c) => (
              <CommentItem
                key={c.id}
                c={c}
                n={numberOf.get(c.id)!}
                replies={vComments.filter((r) => r.parentId === c.id)}
                hot={hot === c.id}
                actor={actor}
                guest={guest}
                canTick={canResolve(c)}
                canModerate={isManager}
                onHover={setHot}
                onSeek={seek}
                onReply={() => {
                  setReplyTo(c.id);
                  setDraftPin(null);
                  setOnCaption(false);
                  box.current?.focus();
                }}
                onTick={() => toggleDone(c.id, actor)}
                onDelete={deleteComment}
                onEdit={(id, txt) => editComment(id, txt).catch((x) => alert((x as Error).message))}
                onReact={(id, emoji) => react(id, emoji).catch(() => {})}
              />
            ))}
            {!shown.length && !(tab === 'fixes' && carried.length) && (
              <div className="px-4 py-10 text-center text-sm text-mute">
                <MessageCircle className="mx-auto mb-2 size-6" />
                {tab === 'fixes' ? 'No change requests on this version.' : 'No comments yet. Click on the media to pin the first one.'}
              </div>
            )}
          </div>

          {/* composer */}
          {isLatest && (
            <form onSubmit={post} className="border-t border-line bg-card p-3">
              {(draftPin || draftTime != null || replyTo || onCaption) && (
                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
                  {replyTo ? (
                    <Chip onClear={() => setReplyTo(null)}>
                      <Reply className="size-3" /> Replying to #{numberOf.get(replyTo)}
                    </Chip>
                  ) : onCaption ? (
                    <Chip onClear={() => setOnCaption(false)}>
                      <Type className="size-3" /> On the caption
                    </Chip>
                  ) : (
                    <>
                      {draftPin && (
                        <Chip onClear={() => setDraftPin(null)}>
                          <MapPin className="size-3" /> Pinned on frame
                        </Chip>
                      )}
                      {draftTime != null && (
                        <Chip onClear={() => setDraftTime(null)}>at {fmtTime(draftTime)}</Chip>
                      )}
                    </>
                  )}
                </div>
              )}
              {!replyTo && !text && (
                <div className="scroll-thin mb-2 flex gap-1.5 overflow-x-auto pb-1">
                  {QUICK.map((q) => (
                    <button
                      type="button"
                      key={q}
                      onClick={() => {
                        setText(q);
                        if (q.includes('great')) setIsFix(false);
                        box.current?.focus();
                      }}
                      className="shrink-0 rounded-full border border-line px-2.5 py-1 text-xs text-ink-2 hover:border-ink/40"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
              {mentionHits.length > 0 && (
                <div className="mb-2 overflow-hidden rounded-xl border border-line bg-paper">
                  {mentionHits.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        insertMention(p);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-lime/40"
                    >
                      <Avatar name={p.name} color={p.color} size={20} /> {p.name}
                      <span className="ml-auto text-xs text-mute">{p.role === 'client' ? 'client' : p.title}</span>
                    </button>
                  ))}
                </div>
              )}
              <textarea
                ref={box}
                rows={2}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (mentionHits.length) insertMention(mentionHits[0]);
                    else post();
                  }
                }}
                placeholder={
                  replyTo
                    ? 'Write a reply…'
                    : onCaption
                      ? 'What should change in the caption?'
                      : v.kind === 'video'
                        ? `Comment at ${fmtTime(draftTime ?? t)} — click the video to pin a spot · @ to mention`
                        : 'Comment — click the image to pin a spot · @ to mention'
                }
                className={`${inputCls} resize-none ${internal && !replyTo ? 'border-amber bg-amber/8' : ''}`}
              />
              {err && <p className="mt-1 text-xs font-medium text-stop">{err}</p>}
              <div className="mt-2 flex items-center gap-2">
                {!replyTo && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-2 select-none">
                    <input type="checkbox" checked={isFix} onChange={(e) => setIsFix(e.target.checked)} className="peer sr-only" />
                    <span className="grid size-4.5 place-items-center rounded-md border border-line peer-checked:border-coral peer-checked:bg-coral">
                      {isFix && <Check className="size-3 text-white" strokeWidth={3} />}
                    </span>
                    Needs a change
                  </label>
                )}
                {!replyTo && actorIsTeam && !guest && (
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-2 select-none" title="Only your team sees internal notes">
                    <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="peer sr-only" />
                    <span className="grid size-4.5 place-items-center rounded-md border border-line peer-checked:border-amber peer-checked:bg-amber">
                      {internal && <Check className="size-3 text-white" strokeWidth={3} />}
                    </span>
                    <StickyNote className="size-3.5" /> Internal
                  </label>
                )}
                <Btn type="submit" variant="ink" className="ml-auto py-1.5" disabled={!text.trim()}>
                  <Send className="size-4" /> Post
                </Btn>
              </div>
            </form>
          )}
        </aside>
      </div>

      <DecisionDialog
        kind={decision}
        version={v.n}
        openFixes={fixes.length - fixesDone}
        onClose={() => setDecision(null)}
        onConfirm={async (note, reasons) => {
          await decide(asset.id, decision!, actor, note, reasons);
          setDecision(null);
        }}
      />
      {!guest && <ShareDialog open={share} onClose={() => setShare(false)} assetId={asset.id} actor={actor} />}
      {!guest && upload && <UploadDialog open onClose={() => setUpload(false)} assetId={asset.id} unlock={unlock} />}
    </div>
  );
}

// ---------- pieces ----------

function PinBadge({ n, done, fix, draft }: { n: number; done?: boolean; fix?: boolean; draft?: boolean }) {
  const bg = draft ? 'bg-lime text-ink' : done ? 'bg-go text-white' : fix ? 'bg-coral text-white' : 'bg-violet text-white';
  return (
    <span className={`relative grid size-7 place-items-center rounded-full rounded-bl-none text-xs font-bold shadow-lg ring-2 ring-white ${bg}`}>
      {done ? <Check className="size-3.5" strokeWidth={3} /> : n}
    </span>
  );
}

function Chip({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-lime/50 px-2 py-0.5 font-semibold">
      {children}
      <button type="button" onClick={onClear} className="rounded-full hover:bg-ink/10" aria-label="Clear">
        <X className="size-3" />
      </button>
    </span>
  );
}

/** Shows @Name mentions in bold violet. */
function RichText({ text, people }: { text: string; people: Person[] }) {
  const names = people.map((p) => p.name).filter(Boolean).sort((a, b) => b.length - a.length);
  if (!names.length) return <>{text}</>;
  const esc = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const parts = text.split(new RegExp(`(@(?:${esc.join('|')}))`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="rounded bg-violet/10 px-0.5 font-semibold text-violet">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function CommentItem({
  c,
  n,
  replies,
  hot,
  actor,
  guest,
  canTick,
  canModerate,
  onHover,
  onSeek,
  onReply,
  onTick,
  onDelete,
  onEdit,
  onReact,
}: {
  c: Comment;
  n: number;
  replies: Comment[];
  hot: boolean;
  actor: string;
  guest: boolean;
  canTick: boolean;
  canModerate: boolean;
  onHover: (id: string | null) => void;
  onSeek: (t: number) => void;
  onReply: () => void;
  onTick: () => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onReact: (id: string, emoji: string) => void;
}) {
  const { people } = useNodd();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [picker, setPicker] = useState(false);
  const signedIn = !guest && !actor.startsWith('guest:');
  const mine = (x: Comment) => x.by === actor && signedIn;
  const canDelete = (x: Comment) => mine(x) || (canModerate && signedIn);

  const grouped = REACTIONS.map((e) => ({ emoji: e, by: c.reactions.filter((r) => r.emoji === e).map((r) => r.by) })).filter((g) => g.by.length);

  const body = (x: Comment) =>
    editing === x.id ? (
      <form
        className="mt-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          onEdit(x.id, draft.trim());
          setEditing(null);
        }}
      >
        <textarea className={`${inputCls} resize-none`} rows={2} value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
        <div className="mt-1 flex justify-end gap-1">
          <Btn type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => setEditing(null)}>
            Cancel
          </Btn>
          <Btn type="submit" variant="ink" className="px-2 py-1 text-xs">
            Save
          </Btn>
        </div>
      </form>
    ) : (
      <p className={`mt-1 text-sm whitespace-pre-line ${x.done && x.id === c.id ? 'line-through decoration-ink/30' : ''}`}>
        <RichText text={x.text} people={people} />
        {x.edited && <span className="ml-1 text-[11px] text-mute">(edited)</span>}
      </p>
    );

  return (
    <div
      id={`c-${c.id}`}
      onMouseEnter={() => onHover(c.id)}
      onMouseLeave={() => onHover(null)}
      className={`rounded-2xl border p-3 transition ${c.internal ? 'border-dashed border-amber/60 bg-amber/5' : 'bg-card'} ${
        hot ? 'border-ink/40 shadow-card' : c.internal ? '' : 'border-line'
      } ${c.done ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full rounded-bl-none text-[11px] font-bold text-white ${
            c.done ? 'bg-go' : c.isFix ? 'bg-coral' : 'bg-violet'
          }`}
        >
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="font-semibold">{personName(people, c.by)}</span>
            {isClientSide(people, c.by) && <span className="rounded bg-violet/10 px-1 text-[10px] font-bold text-violet">CLIENT</span>}
            {c.internal && (
              <span className="inline-flex items-center gap-0.5 rounded bg-amber/20 px-1 text-[10px] font-bold text-[#8a5a00]" title="Only the team sees this">
                <Lock className="size-2.5" /> INTERNAL
              </span>
            )}
            {c.onCaption && <span className="rounded bg-ink/8 px-1 text-[10px] font-bold text-ink-2">CAPTION</span>}
            <span className="text-mute">{ago(c.at)}</span>
            {c.time != null && (
              <button onClick={() => onSeek(c.time!)} className="rounded bg-ink/6 px-1.5 font-mono font-semibold hover:bg-lime">
                {fmtTime(c.time)}
              </button>
            )}
            {c.pin && <MapPin className="size-3 text-mute" />}
          </div>
          {body(c)}

          {grouped.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {grouped.map((g) => (
                <button
                  key={g.emoji}
                  disabled={!signedIn}
                  onClick={() => onReact(c.id, g.emoji)}
                  title={g.by.map((b) => personName(people, b)).join(', ')}
                  className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-xs ${
                    g.by.includes(actor) ? 'border-violet/50 bg-violet/10' : 'border-line bg-paper'
                  }`}
                >
                  {g.emoji} <span className="font-semibold">{g.by.length}</span>
                </button>
              ))}
            </div>
          )}

          {replies.map((r) => (
            <div key={r.id} className="group mt-2 flex gap-2 border-l-2 border-line pl-2.5">
              <Avatar name={personName(people, r.by)} color={personColor(people, r.by)} size={20} />
              <div className="min-w-0 flex-1 text-sm">
                <span className="text-xs font-semibold">{personName(people, r.by)}</span> <span className="text-xs text-mute">{ago(r.at)}</span>
                {body(r)}
              </div>
              {editing !== r.id && (
                <span className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100">
                  {mine(r) && (
                    <button
                      onClick={() => {
                        setEditing(r.id);
                        setDraft(r.text);
                      }}
                      className="text-mute hover:text-ink"
                      aria-label="Edit reply"
                    >
                      <Pencil className="size-3" />
                    </button>
                  )}
                  {canDelete(r) && (
                    <button onClick={() => onDelete(r.id)} className="text-mute hover:text-stop" aria-label="Delete reply">
                      <Trash2 className="size-3" />
                    </button>
                  )}
                </span>
              )}
            </div>
          ))}

          <div className="relative mt-2 flex items-center gap-3 text-xs font-semibold text-mute">
            <button onClick={onReply} className="inline-flex items-center gap-1 hover:text-ink">
              <Reply className="size-3.5" /> Reply
            </button>
            {signedIn && (
              <button onClick={() => setPicker(!picker)} className="inline-flex items-center gap-1 hover:text-ink" aria-label="Add reaction">
                <SmilePlus className="size-3.5" />
              </button>
            )}
            {picker && (
              <span className="absolute bottom-6 left-10 z-10 flex gap-1 rounded-full border border-line bg-card px-2 py-1 shadow-card">
                {REACTIONS.map((e) => (
                  <button
                    key={e}
                    onClick={() => {
                      onReact(c.id, e);
                      setPicker(false);
                    }}
                    className="rounded-full px-1 text-base transition hover:scale-125"
                  >
                    {e}
                  </button>
                ))}
              </span>
            )}
            {c.isFix ? (
              canTick ? (
                <button onClick={onTick} className={`inline-flex items-center gap-1 ${c.done ? 'text-go' : 'hover:text-go'}`}>
                  {c.done ? <CircleCheck className="size-3.5" /> : <Circle className="size-3.5" />}
                  {c.done ? `Fixed${c.doneInVersion ? ` in V${c.doneInVersion}` : ''}` : 'Mark fixed'}
                </button>
              ) : (
                <span className={`inline-flex items-center gap-1 ${c.done ? 'text-go' : 'text-coral'}`}>
                  {c.done ? <CheckCheck className="size-3.5" /> : <Layers className="size-3.5" />}
                  {c.done ? 'Team fixed this' : 'Change requested'}
                </span>
              )
            ) : canTick ? (
              <button onClick={onTick} className={`inline-flex items-center gap-1 ${c.done ? 'text-go' : 'hover:text-go'}`}>
                {c.done ? <CircleCheck className="size-3.5" /> : <Circle className="size-3.5" />}
                {c.done ? 'Resolved · reopen' : 'Resolve'}
              </button>
            ) : (
              c.done && (
                <span className="inline-flex items-center gap-1 text-go">
                  <CheckCheck className="size-3.5" /> Resolved
                </span>
              )
            )}
            <span className="ml-auto flex gap-2">
              {mine(c) && editing !== c.id && (
                <button
                  onClick={() => {
                    setEditing(c.id);
                    setDraft(c.text);
                  }}
                  className="hover:text-ink"
                  aria-label="Edit comment"
                >
                  <Pencil className="size-3.5" />
                </button>
              )}
              {canDelete(c) && (
                <button onClick={() => confirm('Delete this comment and its replies?') && onDelete(c.id)} className="hover:text-stop" aria-label="Delete comment">
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function DecisionNote({ decision, people }: { decision: NonNullable<import('@/lib/nodd/types').Version['decision']>; people: Person[] }) {
  const tone =
    decision.kind === 'approved' ? 'bg-go text-white' : decision.kind === 'changes' ? 'bg-coral text-white' : 'bg-stop text-white';
  const word = decision.kind === 'approved' ? 'Approved' : decision.kind === 'changes' ? 'Changes asked' : 'Rejected';
  return (
    <div className={`rounded-2xl p-3.5 ${tone}`}>
      <p className="font-display text-lg font-bold">{word}</p>
      <p className="text-xs opacity-85">
        by {personName(people, decision.by)} · {new Date(decision.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
      </p>
      {!!decision.reasons?.length && (
        <div className="mt-2 flex flex-wrap gap-1">
          {decision.reasons.map((r) => (
            <span key={r} className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
              {r}
            </span>
          ))}
        </div>
      )}
      {decision.note && <p className="mt-1.5 text-sm">“{decision.note}”</p>}
    </div>
  );
}

function DecisionDialog({
  kind,
  version,
  openFixes,
  onClose,
  onConfirm,
}: {
  kind: DecisionKind | null;
  version: number;
  openFixes: number;
  onClose: () => void;
  onConfirm: (note: string | undefined, reasons: string[]) => Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [reasons, setReasons] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const copy = {
    approved: { title: `Approve V${version}?`, btn: 'Approve', v: 'go' as const, ph: 'Optional: “Go live on Friday”' },
    changes: { title: `Send V${version} back for changes?`, btn: 'Send back', v: 'coral' as const, ph: 'What should change? (your pinned notes go along)' },
    rejected: { title: `Reject V${version}?`, btn: 'Reject', v: 'ink' as const, ph: 'Why? This helps the team restart in the right direction.' },
  };
  if (!kind) return null;
  const c = copy[kind];
  const needsReason = kind !== 'approved';
  const ready = !needsReason || reasons.length > 0 || note.trim().length > 0;

  const close = () => {
    setNote('');
    setReasons([]);
    setErr('');
    onClose();
  };

  return (
    <Modal open onClose={close} title={c.title}>
      {kind === 'approved' && openFixes > 0 && (
        <p className="mb-3 rounded-xl bg-amber/15 px-3 py-2 text-sm text-[#8a5a00]">
          {openFixes} change request{openFixes > 1 ? 's are' : ' is'} still open on this version.
        </p>
      )}
      {kind === 'approved' && <p className="mb-3 text-sm text-mute">Once approved, this version is locked. Changes need a new round.</p>}
      {needsReason && (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-semibold text-ink-2">What’s the reason? Pick one or more, or write it below.</p>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => {
              const on = reasons.includes(r);
              return (
                <button
                  type="button"
                  key={r}
                  onClick={() => setReasons(on ? reasons.filter((x) => x !== r) : [...reasons, r])}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${on ? 'border-ink bg-ink text-paper' : 'border-line hover:border-ink/40'}`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <textarea className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={c.ph} autoFocus />
      {err && <p className="mt-2 text-sm font-medium text-stop">{err}</p>}
      <div className="mt-4 flex items-center justify-end gap-2">
        {needsReason && !ready && <span className="mr-auto text-xs text-mute">A reason is required.</span>}
        <Btn variant="ghost" onClick={close}>
          Cancel
        </Btn>
        <Btn
          variant={c.v}
          disabled={!ready || busy}
          onClick={async () => {
            setBusy(true);
            setErr('');
            try {
              await onConfirm(note.trim() || undefined, reasons);
              setNote('');
              setReasons([]);
            } catch (x) {
              setErr((x as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Saving…' : c.btn}
        </Btn>
      </div>
    </Modal>
  );
}

function ShareDialog({ open, onClose, assetId, actor }: { open: boolean; onClose: () => void; assetId: string; actor: string }) {
  const { assets, share } = useNodd();
  const asset = assets.find((a) => a.id === assetId)!;
  const [copied, setCopied] = useState(false);
  const token = asset.shareToken;
  const link = token && typeof window !== 'undefined' ? `${window.location.origin}/r/${token}` : '';
  const msg = `Hi! ${asset.title} (V${asset.versions.length}) is ready for your review. Tap to watch, comment and approve: ${link}`;

  return (
    <Modal open={open} onClose={onClose} title="Share with client">
      {!token ? (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Create a review link. The client opens it, types their name, comments on the exact spot, and approves — no account needed.
          </p>
          <Btn variant="lime" onClick={() => share(assetId, actor)}>
            <Share2 className="size-4" /> Create review link
          </Btn>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input readOnly value={link} className={`${inputCls} font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
            <Btn
              variant="ink"
              onClick={() => {
                navigator.clipboard.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? 'Copied' : 'Copy'}
            </Btn>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-go px-3.5 py-2 text-sm font-semibold text-white hover:brightness-110"
            >
              Send on WhatsApp
            </a>
            <a
              href={`/r/${token}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-sm font-semibold hover:border-ink/30"
            >
              Open as client
            </a>
          </div>
          <p className="text-xs text-mute">
            Anyone with this link can view, comment and decide on this piece only. Comments and decisions show up on your desk
            instantly.
          </p>
        </div>
      )}
    </Modal>
  );
}

/** Swipe compare for images, side by side for videos. */
function Compare({ a, b }: { a: import('@/lib/nodd/types').Version; b: import('@/lib/nodd/types').Version }) {
  const [pos, setPos] = useState(50);
  const ua = useResolved(a.src);
  const ub = useResolved(b.src);
  if (!ua || !ub) return <div className="text-sm text-white/50">Loading…</div>;

  if (a.kind === 'video' || b.kind === 'video') {
    return (
      <div className="grid w-full max-w-6xl gap-4 md:grid-cols-2">
        {[
          [a, ua],
          [b, ub],
        ].map(([ver, url]) => (
          <figure key={(ver as typeof a).id}>
            <video src={url as string} controls className="max-h-[60vh] w-full rounded-lg bg-black" />
            <figcaption className="mt-2 text-center font-mono text-xs text-white/60">V{(ver as typeof a).n}</figcaption>
          </figure>
        ))}
      </div>
    );
  }

  return (
    <div className="relative max-h-full select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ub} alt="" className="block max-h-[calc(100vh-260px)] max-w-full" draggable={false} />
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ua} alt="" className="size-full object-cover" draggable={false} />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-lime" style={{ left: `${pos}%` }} />
      <span className="absolute top-3 left-3 rounded-full bg-ink/80 px-2 py-0.5 font-mono text-xs">V{a.n}</span>
      <span className="absolute top-3 right-3 rounded-full bg-lime px-2 py-0.5 font-mono text-xs font-bold text-ink">V{b.n}</span>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(+e.target.value)}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
        aria-label="Compare slider"
      />
    </div>
  );
}
