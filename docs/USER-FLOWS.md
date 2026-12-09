# Social Share: how it works for every person

Social Share is where an agency shares social media work (videos, reels, posts, designs) with its clients. The client comments on the exact spot, the team fixes it and uploads the next version, and the client gives a clear decision: **Approve**, **Changes needed** or **Reject**.

There are two sides:

| Side | Roles | What they do |
|---|---|---|
| **Agency (team)** | Owner, Manager, Employee | Add clients, upload work, fix feedback |
| **Client (brand)** | Client, Client viewer | Review, comment, approve or reject |

---

## 1. Register and log in (same screen for everyone)

Nothing opens without login. Open the site → **Welcome page** → pick a tab:

- **Team login**: agency owners, managers and employees
- **Client login**: brands that review and approve

Then sign in, or **Create an account** (email + password, or **Continue with Google**).

- A team account on the Client tab (or a client on the Team tab) gets "Use the other login tab", so nobody lands on the wrong dashboard.
- By default the login ends when the browser closes. Tick **Keep me signed in for 30 days** to stay logged in.

- Forgot your password → "Forgot password?" → email link → `/reset-password` → set a new password → sign in.
- Change your password later from the key icon at the bottom of the left menu.

### After the first sign-in: "Who are you?"

The app checks if anyone has invited this email.

```
Signed in
   │
   ├── An invite exists for this email ──► "You're invited" card ──► Accept ──► Dashboard for that role
   │
   └── No invite ──► "Who are you?"
           ├── I run an agency or studio  ──► Agency name + your name ──► Owner Dashboard
           ├── I work at an agency        ──► Team code + your name   ──► Employee Dashboard (no clients yet)
           └── I'm a client (brand)       ──► "Ask your agency to invite you" (+ "Check again" button)
```

Rules:
- One account belongs to one team.
- A client can **only** join by invite, so they only ever see their own brand.
- A team code makes you an **Employee**. The owner then assigns your clients or changes your role.

### The invite link (fastest route)

The Owner or Manager sends an invite from **Team → Invite**. The person gets an email → opens `/invite/<link>` → sees "X invited you to Agency as Client for Brand" → signs up or signs in **with that same email** → Accept → dashboard.
The link works for 7 days and can be resent or cancelled from the Team page.

### Review link

The team can copy a review link for a piece (`/r/<link>`). It **only opens after login**: a signed-out person sees the Client login, and after signing in the link opens the piece if that account can see that client. Anyone else gets "This link isn't for your account".

---

## 2. Agency side

### Owner: first 10 minutes

1. Register → **I run an agency** → type the agency name (e.g. "Pixel Chai Studio").
2. **Owner Dashboard (Desk)** opens. It's empty, with no sample client.
3. **Clients → New client**: brand name, contact, platforms (Instagram, YouTube…), colours, guidelines.
4. **Team → Invite**:
   - teammates as Manager or Employee, and pick their clients
   - the client's person as Client (can approve) or Client viewer (can only comment)
   - or share the **team join code** (shown at the top of the Team page) with your staff
5. Upload the first piece (the **+** button in the left menu) → pick the client, format and "Need approval by" date.

To rename the team: **Team page → click the agency name at the top (pencil icon)**.

### What each agency role sees

| | Owner | Manager | Employee |
|---|---|---|---|
| Home after login | Owner Desk: KPIs, needs attention, requests, client health, team workload | Same, for **their** clients only | My work: due today, to do, changes requested, waiting on client |
| Clients page | All, add, edit, archive, delete (if no posts) | Their clients, add, edit | (not shown) |
| Team page | Everyone, invite, roles, assign clients, join code | Invite employees and clients | View |
| Upload, new version, share link | ✅ | ✅ | ✅ for assigned clients |
| Assign work to people | ✅ | ✅ | ❌ |

### Daily work loop (employee)

```
Desk ──► "To do" (client request) ──► Start ──► Upload work
     ──► "Changes requested" ──► open piece ──► tick each fix ──► Upload V2
     ──► "Waiting on client" (nothing to do, reminders go out automatically)
     ──► "Done" (approved)
```

Inside a piece (the **Review room**):
- Pins on the image or time-codes on the video, with the comment list on the right
- `@name` to mention someone; **Internal** toggle = a note only the team sees
- Version switcher V1 / V2 / V3 and side-by-side compare
- An approved piece is **locked**. Uploading again asks you to confirm.

---

## 3. Client side

### Client: first time

1. Gets the invite email → opens the link → creates an account with that email → Accept.
2. **Client Home** opens:
   - **Needs your review** (big cards at the top)
   - a calendar of upcoming posts
   - lists: being fixed, approved, rejected
   - **Brand kit** (contact, colours, guidelines, which they can edit themselves)
   - the agency people working on their brand
   - **Invite a colleague** (for example their boss as Client or a teammate as Client viewer)

### Reviewing a piece

```
Client Home ──► open piece ──► click on the spot / pause the video ──► write a comment
           ──► decide:
                 ✅ Approve           → piece is done and locked
                 ✏️ Changes needed    → pick reasons (Text, Colour, Logo…) + note → team gets notified
                 ❌ Reject            → reason required
```

- **Client viewer** can see and comment but has no Approve button.
- A client can also **request new content**: "New request" → title, details, format, due date. It shows up on the agency's Desk under "Content requests".

---

## 4. Notifications (both sides)

Bell icon in the left menu + email (each person can switch off types or pick a daily digest).

| Event | Who is told |
|---|---|
| New piece / new version uploaded | Client |
| Client approves, asks for changes or rejects | Assignee, Owner, Managers |
| Comment / reply / @mention | The people involved |
| New client request | Owner, Managers |
| No reply after 24h / 48h | Client (and Owner/Managers at 48h) |
| Due date passed | Assignee, Owner, Managers |

---

## 5. Full map of pages

| URL | Who | What |
|---|---|---|
| `/` | everyone | Team login / Client login if signed out, otherwise the dashboard for your role |
| `/board` | everyone | All pieces as a board by status |
| `/a/<id>` | team + that brand's client | Review room for one piece |
| `/clients`, `/clients/<id>` | Owner, Manager | Client list and profile |
| `/team`, `/team/<id>` | everyone (clients see "People") | Members, invites, join code |
| `/invite/<link>` | invited person | Accept an invite |
| `/r/<link>` | signed-in client or team | Review link; asks to sign in first |
| `/reset-password` | anyone | Set a new password from the email link |
| `/guide` | everyone | How it works |

---

## 6. Before going live (checklist)

- [ ] MongoDB Atlas: allow the server's IP (not `0.0.0.0/0`)
- [ ] `.env`: `APP_URL`, `JWT_SECRET`, SMTP (a new Gmail app password), Google OAuth keys, `CRON_SECRET`
- [ ] Google OAuth: add the live domain as an authorised redirect
- [ ] A daily cron calls `/api/cron/reminders` with `Authorization: Bearer <CRON_SECRET>`
- [ ] Uploads: move from `public/uploads` to cloud storage (S3/R2/Cloudinary) before real clients
