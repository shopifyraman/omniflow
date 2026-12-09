'use client';

import {
  ArrowRight,
  Bell,
  Brush,
  CalendarClock,
  CircleCheck,
  Clock,
  Columns2,
  FileCheck2,
  KeyRound,
  Layers,
  MapPin,
  MessageCircle,
  RefreshCcw,
  Rocket,
  Share2,
  Smartphone,
  Sparkles,
  Upload,
  UsersRound,
  WandSparkles,
} from 'lucide-react';
import { PageHead } from './Shell';
import { STATUS_META, StatusPill } from './ui';
import type { Status } from '@/lib/nodd/types';

const FLOW = [
  { icon: Upload, who: 'Team', title: 'Upload', text: 'Drop the video or design. Pick the client, format and the date you need approval by.' },
  { icon: Share2, who: 'Team', title: 'Share', text: 'Create a review link and send it — copy, or one tap to WhatsApp.' },
  { icon: MapPin, who: 'Client', title: 'Mark', text: 'Client clicks the exact spot (and second) and types the change. Each one lands on the fix list.' },
  { icon: Layers, who: 'Team', title: 'Fix', text: 'Tick each fix as done, then upload V2. Nodd notes “fixed 3 of 3” automatically.' },
  { icon: CircleCheck, who: 'Client', title: 'Nod', text: 'Approve, ask for changes again, or reject — with name, time and a note on record.' },
];

const HOWTO = [
  { icon: MapPin, title: 'Pin a comment', text: 'In the review room, click anywhere on the image or video. A numbered pin appears; type your note and press Enter.' },
  { icon: Clock, title: 'Time-coded notes', text: 'On videos, the comment saves the second you paused at. Dots on the timeline jump straight there.' },
  { icon: Layers, title: 'Fix list', text: '“Needs a change” turns a comment into a to-do. The team ticks it off; the client sees “Team fixed this”.' },
  { icon: Columns2, title: 'Compare versions', text: 'Open V2 or later and hit “Compare”. Images get a swipe slider, videos play side by side.' },
  { icon: Share2, title: 'Client link', text: '“Share with client” makes a link. The client only types a name — no account, no app.' },
  { icon: MessageCircle, title: 'Replies', text: 'Reply under any comment to keep the conversation on that exact point, not in a long chat.' },
];

const ROLES = [
  ['Upload & new versions', true, false],
  ['Share review link', true, false],
  ['Comment, pin, reply', true, true],
  ['Mark a fix as done', true, false],
  ['Approve / changes / reject', false, true],
  ['See all clients', true, false],
  ['Needs an account', true, false],
] as const;

const NEXT = [
  { icon: KeyRound, title: 'Google sign-in + roles', text: 'One-click Google login, and admin vs. editor rights inside a team.', tag: 'Soon' },
  { icon: Bell, title: 'Notifications', text: 'Email / WhatsApp ping when a client comments or approves, and a reminder before the due date.', tag: 'Must' },
  { icon: Brush, title: 'Draw on the frame', text: 'Circle or arrow on the image/video frame, saved with the comment.', tag: 'Soon' },
  { icon: WandSparkles, title: 'AI feedback summary', text: '“Client wants: bigger logo, shorter intro, warmer colour.” One line from 20 comments.', tag: 'Soon' },
  { icon: FileCheck2, title: 'Approval certificate', text: 'One-click PDF: final version, who approved, when — useful for invoices and disputes.', tag: 'Soon' },
  { icon: UsersRound, title: 'Multiple approvers', text: 'Require both Marketing and Legal to approve before it counts as approved.', tag: 'Later' },
  { icon: CalendarClock, title: 'Content calendar + auto-post', text: 'Once approved, schedule straight to Instagram / YouTube.', tag: 'Later' },
  { icon: Smartphone, title: 'Install as phone app', text: 'PWA so clients add Nodd to their home screen.', tag: 'Later' },
];

export function Guide() {

  return (
    <div className="pb-20">
      <PageHead kicker="Guide" title="How Nodd works" />

      <div className="space-y-14 px-6 md:px-10">
        {/* flow */}
        <section>
          <h2 className="mb-1 font-display text-2xl font-bold">The flow, in 5 steps</h2>
          <p className="mb-6 text-mute">Steps 3 → 4 repeat until the client approves. Every round is a new version, nothing gets overwritten.</p>
          <ol className="grid gap-3 md:grid-cols-5">
            {FLOW.map((s, i) => (
              <li key={s.title} className="relative rounded-3xl border border-line bg-card p-5 shadow-card">
                <div className="mb-4 flex items-center justify-between">
                  <span className={`grid size-11 place-items-center rounded-2xl ${s.who === 'Client' ? 'bg-violet text-white' : 'bg-lime text-ink'}`}>
                    <s.icon className="size-5" />
                  </span>
                  <span className="font-mono text-xs text-mute">0{i + 1}</span>
                </div>
                <p className="text-[11px] font-bold tracking-wider text-mute uppercase">{s.who}</p>
                <h3 className="font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-2">{s.text}</p>
                {i < FLOW.length - 1 && <ArrowRight className="absolute top-1/2 -right-3 z-10 hidden size-5 -translate-y-1/2 text-mute md:block" />}
              </li>
            ))}
          </ol>
          <div className="mt-3 flex items-center gap-2 text-sm text-mute md:justify-end md:pr-[22%]">
            <RefreshCcw className="size-4" /> Mark → Fix → Share again, until approved
          </div>
        </section>

        {/* how to */}
        <section>
          <h2 className="mb-6 font-display text-2xl font-bold">Inside the review room</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {HOWTO.map((h) => (
              <div key={h.title} className="flex gap-4 rounded-3xl border border-line bg-card p-5">
                <h.icon className="size-5 shrink-0 text-violet" />
                <div>
                  <h3 className="font-semibold">{h.title}</h3>
                  <p className="mt-1 text-sm text-ink-2">{h.text}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-mute">
            Shortcuts: <kbd className="rounded border border-line bg-card px-1.5 font-mono text-xs">Space</kbd> play/pause ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 font-mono text-xs">Enter</kbd> post ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 font-mono text-xs">Shift + Enter</kbd> new line ·{' '}
            <kbd className="rounded border border-line bg-card px-1.5 font-mono text-xs">Esc</kbd> close dialogs
          </p>
        </section>

        {/* roles + statuses */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-line bg-card p-6">
            <h2 className="mb-4 font-display text-2xl font-bold">Who can do what</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-mute">
                  <th className="pb-2 font-semibold"></th>
                  <th className="pb-2 text-center font-semibold">Team</th>
                  <th className="pb-2 text-center font-semibold">Client</th>
                </tr>
              </thead>
              <tbody>
                {ROLES.map(([what, team, client]) => (
                  <tr key={what} className="border-t border-line">
                    <td className="py-2.5">{what}</td>
                    <td className="text-center">{team ? <CircleCheck className="mx-auto size-4 text-go" /> : <span className="text-mute">—</span>}</td>
                    <td className="text-center">{client ? <CircleCheck className="mx-auto size-4 text-go" /> : <span className="text-mute">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-mute">A client opens a review link and sees only that one piece — no login, just their name.</p>
          </div>

          <div className="rounded-3xl border border-line bg-card p-6">
            <h2 className="mb-4 font-display text-2xl font-bold">Statuses</h2>
            <ul className="space-y-3">
              {(Object.keys(STATUS_META) as Status[]).map((s) => (
                <li key={s} className="flex items-start gap-3">
                  <span className="w-36 shrink-0">
                    <StatusPill status={s} />
                  </span>
                  <span className="text-sm text-ink-2">
                    {
                      {
                        in_review: 'A new version is out. Waiting on the client.',
                        changes: 'Client sent it back. The fix list tells the team what to do.',
                        approved: 'Locked in. Ready to publish.',
                        rejected: 'Wrong direction. Start a fresh piece with the client’s note in mind.',
                      }[s]
                    }
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-3 text-xs text-mute">
              <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-coral" /> change request</span>
              <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-violet" /> comment</span>
              <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-go" /> fixed</span>
            </div>
          </div>
        </section>

        {/* next */}
        <section>
          <div className="mb-6 flex items-center gap-3">
            <Rocket className="size-6 text-coral" />
            <h2 className="font-display text-2xl font-bold">What we can add next</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {NEXT.map((n) => (
              <div key={n.title} className="rounded-3xl border border-line bg-card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <n.icon className="size-5 text-ink" />
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      n.tag === 'Must' ? 'bg-coral/15 text-[#b23a1f]' : n.tag === 'Soon' ? 'bg-lime/60 text-ink' : 'bg-ink/8 text-mute'
                    }`}
                  >
                    {n.tag.toUpperCase()}
                  </span>
                </div>
                <h3 className="font-semibold">{n.title}</h3>
                <p className="mt-1 text-sm text-ink-2">{n.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* about */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-ink p-6 text-paper">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 size-5 text-lime" />
            <div className="text-sm">
              <p className="font-semibold">Under the hood</p>
              <p className="text-paper/70">
                Supabase (Postgres, Auth, Storage, Realtime) keeps every team’s work private and in sync. Icons: Lucide. Built with
                Next.js, Tailwind and Zustand.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
