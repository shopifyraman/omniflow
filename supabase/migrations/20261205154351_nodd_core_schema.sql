-- ============ tables ============
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now()
);

create table public.members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  title text not null default '',
  color text not null default '#7C5CFF',
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index members_user_idx on public.members(user_id);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  tagline text not null default '',
  color text not null default '#7C3AED',
  created_at timestamptz not null default now()
);
create index brands_ws_idx on public.brands(workspace_id);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_id uuid not null references public.brands(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  format text not null default 'Post',
  channel text not null default 'Instagram',
  caption text not null default '',
  status text not null default 'in_review' check (status in ('in_review', 'changes', 'approved', 'rejected')),
  due date,
  owner_id uuid references auth.users(id) on delete set null,
  share_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assets_ws_idx on public.assets(workspace_id);
create index assets_brand_idx on public.assets(brand_id);
create index assets_owner_idx on public.assets(owner_id);

create table public.versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  n int not null check (n >= 1),
  kind text not null check (kind in ('image', 'video')),
  src text not null,
  file_name text,
  note text not null default '',
  by_user uuid references auth.users(id) on delete set null,
  decision_kind text check (decision_kind in ('approved', 'changes', 'rejected')),
  decision_by text,
  decision_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  unique (asset_id, n)
);
create index versions_ws_idx on public.versions(workspace_id);
create index versions_by_idx on public.versions(by_user);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  version_id uuid not null references public.versions(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null check (char_length(author_name) between 1 and 60),
  is_client boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  pin_x real check (pin_x between 0 and 1),
  pin_y real check (pin_y between 0 and 1),
  time_sec real check (time_sec >= 0),
  parent_id uuid references public.comments(id) on delete cascade,
  is_fix boolean not null default false,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index comments_ws_idx on public.comments(workspace_id);
create index comments_asset_idx on public.comments(asset_id);
create index comments_version_idx on public.comments(version_id);
create index comments_parent_idx on public.comments(parent_id);
create index comments_author_idx on public.comments(author_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  kind text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  is_client boolean not null default false,
  body text not null,
  created_at timestamptz not null default now()
);
create index events_ws_time_idx on public.events(workspace_id, created_at desc);
create index events_asset_idx on public.events(asset_id);
create index events_actor_idx on public.events(actor_id);

-- ============ triggers: workspace_id is always derived, never trusted from the client ============
create function public.fill_ws_from_brand() returns trigger language plpgsql set search_path = '' as $$
begin
  select b.workspace_id into new.workspace_id from public.brands b where b.id = new.brand_id;
  new.updated_at := now();
  return new;
end $$;
create trigger assets_fill_ws before insert or update on public.assets
  for each row execute function public.fill_ws_from_brand();

create function public.fill_ws_from_asset() returns trigger language plpgsql set search_path = '' as $$
begin
  select a.workspace_id into new.workspace_id from public.assets a where a.id = new.asset_id;
  return new;
end $$;
create trigger versions_fill_ws before insert on public.versions
  for each row execute function public.fill_ws_from_asset();
create trigger events_fill_ws before insert on public.events
  for each row execute function public.fill_ws_from_asset();

create function public.check_comment() returns trigger language plpgsql set search_path = '' as $$
begin
  select a.workspace_id into new.workspace_id from public.assets a where a.id = new.asset_id;
  if not exists (select 1 from public.versions v where v.id = new.version_id and v.asset_id = new.asset_id) then
    raise exception 'version does not belong to this piece';
  end if;
  if new.parent_id is not null and not exists (
    select 1 from public.comments p where p.id = new.parent_id and p.version_id = new.version_id
  ) then
    raise exception 'reply target not found';
  end if;
  return new;
end $$;
create trigger comments_check before insert on public.comments
  for each row execute function public.check_comment();

-- ============ access ============
create function public.is_member(ws uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m where m.workspace_id = ws and m.user_id = (select auth.uid())
  );
$$;

alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.brands enable row level security;
alter table public.assets enable row level security;
alter table public.versions enable row level security;
alter table public.comments enable row level security;
alter table public.events enable row level security;

create policy "members read workspace" on public.workspaces for select to authenticated using (public.is_member(id));
create policy "members rename workspace" on public.workspaces for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

create policy "members see teammates" on public.members for select to authenticated using (public.is_member(workspace_id));
create policy "edit own profile" on public.members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "members manage brands" on public.brands for all to authenticated
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members manage assets" on public.assets for all to authenticated
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members manage versions" on public.versions for all to authenticated
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members manage comments" on public.comments for all to authenticated
  using (public.is_member(workspace_id)) with check (public.is_member(workspace_id));
create policy "members read events" on public.events for select to authenticated using (public.is_member(workspace_id));
create policy "members add events" on public.events for insert to authenticated with check (public.is_member(workspace_id));

-- realtime for the team desk
alter publication supabase_realtime add table public.brands, public.assets, public.versions, public.comments, public.events;
