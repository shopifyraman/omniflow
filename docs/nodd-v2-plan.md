# Nodd v2: roles, dashboards and the full approval flow

## Where the app is today

- Everyone who signs in is the same kind of user: a workspace member with a free-text `title`. There are no roles.
- Clients have no login. They review through a public share link (`/r/[token]`).
- Pages: Desk (`/`), Board (`/board`), Guide (`/guide`), asset review (`/a/[id]`), client review (`/r/[token]`).
- Data: User, Workspace (members, joinCode), Brand (the client company), Asset (versions, decision, status, due), Comment, Event.

So the "admin dashboard" you see is the only dashboard. v2 adds real roles and one dashboard for each role.

---

## 1. Roles

| Role | Who | Can do |
|---|---|---|
| **Owner / Admin** | Agency owner | Everything: invite people, manage clients, assign work, see all reports, billing and settings |
| **Manager** | Account manager / team lead | Manage the clients assigned to them, assign employees, send work to the client, give the internal OK |
| **Employee** | Designer / editor / writer | Upload work, upload new versions, reply to comments, see only their assigned tasks |
| **Client** | Brand owner / marketing person | See only their own brand, approve / request changes / reject, comment, add teammates (client approvers) |
| **Client viewer** (optional) | The client's boss or another stakeholder | View and comment, but not give the final decision |

Each person logs in and sees **their own dashboard**. Public share links still work for clients who don't want to log in.

---

## 2. Main flow (post lifecycle)

```
Brief → Draft → Internal review → Client review → Changes requested ⟲ → Approved → Scheduled → Published
                         ↘ Rejected (archived with reason)
```

1. **Brief**: the client or manager creates a request (e.g. "3 Diwali posts for Instagram, due 25 Oct") with references, captions and platform.
2. **Assign**: the manager assigns it to an employee with a due date.
3. **Draft (v1)**: the employee uploads the image/video/carousel plus caption and hashtags.
4. **Internal review** (optional, on by default): the manager checks it first, so the client never sees half-done work.
5. **Send to client**: the client gets an email/WhatsApp notification and a link.
6. **Client decision**:
   - ✅ **Approve**: locked, moves to "Ready to publish".
   - 🔁 **Request changes**: a reason is **required**, and pins on the image or video timestamp are encouraged.
   - ❌ **Reject**: a reason is required (wrong concept, off-brand…).
7. **Revision (v2, v3…)**: the employee uploads a new version. Old comments carry over as a "to-do" checklist; each one is ticked "fixed" before resending.
8. **Compare**: the client sees v1 and v2 side by side, or with a slider.
9. **Approved → Scheduled → Published**: date, platform, and the live post link pasted back.
10. **Reminders**: after 24h/48h without a decision, the client gets a reminder and the manager gets an alert.

---

## 3. Dashboards

### Admin / Owner dashboard
- KPIs: total posts this month, waiting on client, waiting on team, approved, overdue
- **Average approval time** per client, and **revision rounds** per post
- Client list with health status (🟢 on time / 🟡 slow / 🔴 overdue)
- Employee workload: open tasks per person, overdue per person, approval rate on first try
- Activity feed for the whole agency
- Quick actions: + Client, + Employee, + Brief

### Clients page (admin / manager)
- Table: name, logo, contact person, email, phone, platforms, assigned manager, active posts, plan, status (active / paused)
- **Client profile**: contact info, brand kit (logo, colours, fonts, do's & don'ts), social handles, contract dates, notes, all their posts, approval history, files
- Edit / update client info, invite client users, pause or archive a client

### Employees page (admin)
- Table: name, role, title (designer / editor), email, phone, assigned clients, open tasks, overdue, joined date, active / inactive
- **Employee profile**: info, skills, assigned clients, current tasks, history, avg. turnaround time, first-time approval %
- Invite, change role, deactivate (their work stays)

### Employee dashboard
- "My tasks" grouped: To do · Changes requested · Waiting on client · Done
- Due today / overdue at the top
- Unread comments on my posts
- One-click "Upload new version"

### Client dashboard
- "**Needs your review**" at the very top with a count badge
- Content calendar (month / week) of their posts
- Approved / in progress / published lists
- Request new content (brief form)
- Brand kit they can update
- Their own team (invite a colleague as approver or viewer)

---

## 4. Comments and feedback (core feature)

- **Pin comments** on an exact spot of an image (x/y) ✅ partly there; extend to carousels (per slide)
- **Video timestamp comments**: click on the timeline, comment at 0:12
- **Threaded replies**, **@mentions** (sends a notification), emoji reactions
- **Resolve / reopen** a comment; the "fixed in v2" link connects the comment to the version that fixed it
- **Required reason** for Request changes / Reject, with quick chips: "Text change", "Colour", "Logo", "Wrong size", "Caption", "Music", "Other"
- **Caption comments**: comment on the caption text, not just the media
- **Internal-only comments** (team notes the client never sees) vs. client-visible comments
- Attachments in comments (reference image, voice note)
- Edit / delete your own comment, with an "edited" label
- Comment checklist on each new version: "4 of 5 fixed"

---

## 5. Notifications

- In-app bell with unread count
- Email (already set up with Gmail SMTP) for: new item to review, decision made, new comment / mention, reminder, overdue
- **Daily digest** email instead of many single emails (user setting)
- WhatsApp notifications via the WhatsApp Business API (later; costs money)
- Per-user settings: what to get, and by email / in-app

---

## 6. More feature ideas

**Content**
- Carousel (multiple images in one post), reels, stories, PDFs
- Caption + hashtags + platform (Instagram / Facebook / LinkedIn / YouTube) per post
- Platform preview: shows how it looks in an Instagram feed / story frame
- Templates for recurring briefs

**Planning**
- Content calendar with drag-and-drop dates
- Monthly content plan the client approves in one go (bulk approve)
- Labels / campaigns (e.g. "Diwali 2026")

**Control and trust**
- Full **audit trail**: who approved what, when, which version (useful in disputes)
- Approval lock: an approved version can't be edited, only a new version created
- Download the approved final file in full quality; watermark on unapproved previews
- Share link with expiry and an optional password

**Reports**
- Monthly report per client (PDF): posts delivered, approval time, revision rounds
- Employee performance report
- Export to CSV

**Later / premium**
- AI: auto-summarise long comment threads into a to-do list; caption suggestions; spell-check captions
- Auto-publish to Instagram/Facebook via Meta API after approval
- Client portal on your own domain with your logo (white-label)
- Mobile PWA with push notifications
- Plans and billing (Razorpay / Stripe) if you sell Nodd to other agencies

---

## 7. Build order (suggested)

1. **Roles + login for clients** (data model, permissions on every API route)
2. **Admin dashboard + Clients page + Employees page** (CRUD, profiles)
3. **Employee dashboard + Client dashboard**
4. **Comment upgrades**: required reasons, video timestamps, resolve, internal notes, @mentions
5. **Notifications**: in-app bell + email settings + reminders
6. Calendar, carousel, captions, platform preview
7. Reports, audit trail export
8. AI and auto-publish

---

## 8. The prompt (copy-paste this to build v2)

```text
You are working in my existing Next.js 16 (App Router, Turbopack) + React 19 + Tailwind v4 + MongoDB (mongoose)
project "Nodd", a client approval platform where an agency's employees upload images/videos and clients
approve, request changes or reject them. Read node_modules/next/dist/docs/ before writing code: this Next.js
version has breaking changes (e.g. route params are Promises). Keep the current brand (paper #f4f1ea,
ink #14130f, lime #d4ff3a, coral #ff6b4a, violet #7c5cff, Bricolage Grotesque + Geist, lucide-react icons)
and the existing auth (JWT cookie "nodd_session", bcrypt passwords, Google sign-in, Gmail SMTP in src/lib/mail.ts).

GOAL: add real roles and a dashboard for each role, plus a complete review and comment workflow.

1. ROLES & PERMISSIONS
- Roles per workspace member: owner, manager, employee, client, client_viewer.
- Clients belong to one Brand (client company) and can only ever see that brand's data.
- Employees see only brands/tasks assigned to them; managers see their assigned brands; owner sees all.
- Enforce permissions on the SERVER in every API route (one helper, e.g. requireRole / canAccessBrand),
  not only in the UI. Keep public share links (/r/[token]) working for clients without a login.
- Invite by email: owner/manager sends an invite (email with a link, 7-day expiry) choosing the role and brand.

2. DATA MODEL CHANGES
- Member: role, phone, skills[], active, assignedBrandIds[].
- Brand (client): contactName, email, phone, logo, colours, fonts, guidelines, socialHandles, platforms[],
  managerId, contract start/end, notes, status (active/paused/archived).
- Asset (post): type (image/video/carousel), caption, hashtags, platform, campaign/labels, assigneeId,
  dueDate, scheduledAt, publishedUrl, status flow:
  brief → draft → internal_review → client_review → changes → approved → scheduled → published (+ rejected).
- Comment: versionNumber, x/y pin (image), slideIndex (carousel), timestampSec (video), parentId (threads),
  mentions[], visibility (internal | client), resolved, resolvedInVersion, attachments[], editedAt.
- Decision: kind, required reason text + reason chips, by, at, versionNumber.
- Notification: userId, type, assetId, read, createdAt.
- Keep an Event (audit trail) for every action.

3. DASHBOARDS (new pages, responsive, same design language)
- Owner: KPI cards (this month, waiting on client, waiting on team, approved, overdue), average approval time,
  revision rounds, client health list, employee workload, agency activity feed, quick actions.
- /clients: searchable table + client profile page (info edit, brand kit, users, posts, approval history).
- /team: employees table + profile page (info edit, role change, assigned clients, tasks, turnaround time,
  first-time approval %, deactivate).
- Employee home: My tasks grouped (To do, Changes requested, Waiting on client, Done), overdue first,
  unread comments, one-click "Upload new version".
- Client home: "Needs your review" first with a count, content calendar, approved/published lists,
  "Request new content" brief form, brand kit, invite a colleague.

4. REVIEW & COMMENTS
- Request changes and Reject require a reason (text + quick chips: Text, Colour, Logo, Size, Caption, Music, Other).
- Pin comments on images and carousel slides; timestamp comments on videos (click the timeline).
- Threads, @mentions, reactions, resolve/reopen, internal-only notes hidden from clients, edit/delete own.
- New version: open comments from the last version become a checklist the employee ticks before resending.
- Version compare: side by side and slider. Approved versions are locked.

5. NOTIFICATIONS
- In-app bell with unread count; email via the existing src/lib/mail.ts for: review needed, decision,
  mention/new comment, reminder after 24h and 48h with no decision, overdue. Per-user settings + daily digest.

6. QUALITY
- Add a seed script with one owner, one manager, two employees, two clients (two brands) and sample posts.
- Every new API route validates input and checks permissions; add tests for the permission helper.
- Run lint and build, then click through each role's dashboard in the browser and fix what breaks.

Build in this order and stop for my review after each step:
(1) roles + permissions + invites, (2) owner dashboard + clients + team pages, (3) employee and client
dashboards, (4) review and comment upgrades, (5) notifications.
```
