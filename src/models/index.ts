import mongoose, { Schema, models, model } from 'mongoose';

const UserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // empty for accounts that only use Google
    passwordHash: { type: String },
    googleId: { type: String, unique: true, sparse: true },
    name: { type: String },
    avatar: { type: String },
    resetTokenHash: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null },
    resetRequestedAt: { type: Date, default: null },
    // what to be told about, and how (see lib/nodd/notify.ts)
    notifyPrefs: {
      email: { type: Boolean, default: true },
      digest: { type: Boolean, default: false },
      off: { type: [String], default: [] },
    },
    digestSentAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const MemberSubSchema = new Schema(
  {
    userId: { type: String, required: true },
    name: { type: String, required: true },
    title: { type: String, default: 'Team' },
    color: { type: String, default: '#7C3AED' },
    // owner | manager | employee | client | client_viewer (missing on old records; see lib/permissions.ts)
    role: { type: String, enum: ['owner', 'manager', 'employee', 'client', 'client_viewer'] },
    // clients this person can see; ignored for the owner, who sees everything
    brandIds: { type: [String], default: undefined },
    phone: { type: String, default: '' },
    skills: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const WorkspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    joinCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    members: { type: [MemberSubSchema], default: [] },
  },
  { timestamps: true },
);

const BrandSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, required: true },
    tagline: { type: String, default: '' },
    contactName: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    phone: { type: String, default: '' },
    website: { type: String, default: '' },
    socials: { type: String, default: '' },
    platforms: { type: [String], default: [] },
    // brand kit: fonts, colours, do's and don'ts
    guidelines: { type: String, default: '' },
    // internal notes, never shown to the client
    notes: { type: String, default: '' },
    managerId: { type: String, default: '' },
    status: { type: String, enum: ['active', 'paused', 'archived'], default: 'active' },
  },
  { timestamps: true },
);

const DecisionSubSchema = new Schema(
  {
    kind: { type: String, enum: ['approved', 'changes', 'rejected'], required: true },
    by: { type: String, required: true },
    byUserId: { type: String, default: null },
    at: { type: Date, default: Date.now },
    note: { type: String },
    reasons: { type: [String], default: [] },
  },
  { _id: false },
);

const VersionSubSchema = new Schema({
  n: { type: Number, required: true },
  kind: { type: String, enum: ['image', 'video'], required: true },
  src: { type: String, required: true },
  fileName: { type: String },
  note: { type: String, default: '' },
  by: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  decision: { type: DecisionSubSchema, default: undefined },
});

const AssetSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    brandId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    format: { type: String, required: true },
    channel: { type: String, required: true },
    caption: { type: String, default: '' },
    status: { type: String, enum: ['in_review', 'changes', 'approved', 'rejected'], default: 'in_review' },
    due: { type: String, default: '' },
    ownerId: { type: String, required: true },
    // who does the work (defaults to the uploader)
    assigneeId: { type: String, default: '' },
    briefId: { type: String, default: '' },
    // reminders already sent for the current version: 1 = after 24h, 2 = after 48h
    remindStage: { type: Number, default: 0 },
    // the due date we already sent an overdue alert for
    overdueFor: { type: String, default: '' },
    shareToken: { type: String, unique: true, sparse: true },
    versions: { type: [VersionSubSchema], default: [] },
  },
  { timestamps: true },
);

const CommentSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    assetId: { type: String, required: true, index: true },
    versionId: { type: String, required: true },
    authorId: { type: String, default: null },
    authorName: { type: String, required: true },
    isClient: { type: Boolean, default: false },
    body: { type: String, required: true },
    pinX: { type: Number, default: null },
    pinY: { type: Number, default: null },
    timeSec: { type: Number, default: null },
    parentId: { type: String, default: null },
    isFix: { type: Boolean, default: false },
    done: { type: Boolean, default: false },
    // the version number in which it was marked fixed / resolved
    doneInVersion: { type: Number, default: null },
    // team-only note, never shown to clients
    internal: { type: Boolean, default: false },
    onCaption: { type: Boolean, default: false },
    mentions: { type: [String], default: [] },
    reactions: { type: [{ emoji: String, by: String, _id: false }], default: [] },
    editedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const EventSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    assetId: { type: String, required: true },
    kind: { type: String, required: true },
    actorId: { type: String, default: null },
    actorName: { type: String, required: true },
    body: { type: String, required: true },
  },
  { timestamps: true },
);

const InviteSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, default: '' },
    role: { type: String, enum: ['owner', 'manager', 'employee', 'client', 'client_viewer'], required: true },
    brandIds: { type: [String], default: [] },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    invitedBy: { type: String, required: true },
    invitedByName: { type: String, default: '' },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const BriefSchema = new Schema(
  {
    workspaceId: { type: String, required: true, index: true },
    brandId: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    details: { type: String, default: '' },
    format: { type: String, default: 'Post' },
    channel: { type: String, default: 'Instagram' },
    due: { type: String, default: '' },
    references: { type: String, default: '' },
    createdBy: { type: String, required: true },
    createdByName: { type: String, default: '' },
    assigneeId: { type: String, default: '' },
    // open -> in_progress -> done (an asset was uploaded for it); cancelled
    status: { type: String, enum: ['open', 'in_progress', 'done', 'cancelled'], default: 'open' },
    assetId: { type: String, default: '' },
  },
  { timestamps: true },
);

const NotificationSchema = new Schema(
  {
    workspaceId: { type: String, required: true },
    userId: { type: String, required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    link: { type: String, default: '/' },
    actorName: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);
NotificationSchema.index({ userId: 1, createdAt: -1 });

// In development a hot reload re-runs this file. Re-register each model so schema changes
// (like a new field) take effect instead of the old cached schema silently dropping them.
function define(name: string, schema: Schema) {
  if (process.env.NODE_ENV !== 'production' && models[name]) mongoose.deleteModel(name);
  return models[name] || model(name, schema);
}

export const UserModel = define('User', UserSchema);
export const WorkspaceModel = define('Workspace', WorkspaceSchema);
export const BrandModel = define('Brand', BrandSchema);
export const AssetModel = define('Asset', AssetSchema);
export const CommentModel = define('Comment', CommentSchema);
export const EventModel = define('Event', EventSchema);
export const InviteModel = define('Invite', InviteSchema);
export const BriefModel = define('Brief', BriefSchema);
export const NotificationModel = define('Notification', NotificationSchema);
