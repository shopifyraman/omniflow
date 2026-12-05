-- ============ sample content for a new workspace ============
create function public.seed_workspace(ws uuid, uid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b_chai uuid; b_volt uuid; a_reel uuid; a_poster uuid; v_reel uuid; v_p1 uuid; v_p2 uuid;
begin
  insert into public.brands(workspace_id, name, tagline, color) values (ws, 'Chai Republic (sample)', 'Café chain · 14 outlets', '#C2410C') returning id into b_chai;
  insert into public.brands(workspace_id, name, tagline, color) values (ws, 'Volt Motors (sample)', 'EV scooters', '#2563EB') returning id into b_volt;

  insert into public.assets(brand_id, workspace_id, title, format, channel, caption, status, due, owner_id, share_token)
  values (b_chai, ws, 'Monsoon Masala Chai — launch reel', 'Reel', 'Instagram',
          'Baarish + garam chai = perfect. Monsoon Masala is back ☔️', 'changes', current_date + 3, uid,
          replace(gen_random_uuid()::text, '-', ''))
  returning id into a_reel;
  insert into public.versions(asset_id, workspace_id, n, kind, src, note, by_user, decision_kind, decision_by, decision_at, decision_note)
  values (a_reel, ws, 1, 'video', 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
          'First cut, music placeholder.', uid, 'changes', 'Priya (sample client)', now() - interval '2 hours', 'Close! Two fixes and we are good.')
  returning id into v_reel;
  insert into public.comments(asset_id, workspace_id, version_id, author_name, is_client, body, pin_x, pin_y, time_sec, is_fix, created_at) values
    (a_reel, ws, v_reel, 'Priya (sample client)', true, 'Logo is too small here, make it twice the size.', 0.18, 0.14, 1.2, true, now() - interval '3 hours'),
    (a_reel, ws, v_reel, 'Priya (sample client)', true, 'Hold this shot 1 second longer, it feels rushed.', 0.55, 0.5, 3.4, true, now() - interval '170 minutes'),
    (a_reel, ws, v_reel, 'Priya (sample client)', true, 'Colours look great 👌', null, null, 4.5, false, now() - interval '160 minutes');
  insert into public.events(asset_id, workspace_id, kind, actor_name, is_client, body, created_at)
  values (a_reel, ws, 'changes', 'Priya (sample client)', true, 'asked for changes on V1', now() - interval '2 hours');

  insert into public.assets(brand_id, workspace_id, title, format, channel, caption, status, due, owner_id)
  values (b_volt, ws, 'Volt X1 — festive offer poster', 'Post', 'Instagram',
          'Ride into the season. Flat ₹8,000 off on Volt X1. ⚡', 'in_review', current_date + 1, uid)
  returning id into a_poster;
  insert into public.versions(asset_id, workspace_id, n, kind, src, note, by_user, decision_kind, decision_by, decision_at, decision_note, created_at)
  values (a_poster, ws, 1, 'image', 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=1400&q=80&auto=format&fit=crop',
          'Hero shot with offer lockup.', uid, 'changes', 'Rohan (sample client)', now() - interval '1 day', 'Offer needs to be bigger.', now() - interval '2 days')
  returning id into v_p1;
  insert into public.comments(asset_id, workspace_id, version_id, author_name, is_client, body, pin_x, pin_y, is_fix, done, created_at)
  values (a_poster, ws, v_p1, 'Rohan (sample client)', true, 'Offer text should be the hero. Bigger.', 0.5, 0.8, true, true, now() - interval '1 day');
  insert into public.versions(asset_id, workspace_id, n, kind, src, note, by_user)
  values (a_poster, ws, 2, 'image', 'https://images.unsplash.com/photo-1449426468159-d96dbf08f19f?w=1400&q=80&auto=format&fit=crop',
          'Bigger offer, new angle. Fixed 1 of 1.', uid);
  insert into public.events(asset_id, workspace_id, kind, actor_id, actor_name, body)
  select a_poster, ws, 'version', uid, m.name, 'uploaded V2 · fixed 1 of 1' from public.members m where m.workspace_id = ws and m.user_id = uid;
end $$;

-- ============ onboarding ============
create function public.create_workspace(p_name text, p_member_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare ws uuid; uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  insert into public.workspaces(name) values (trim(p_name)) returning id into ws;
  insert into public.members(workspace_id, user_id, name, role, color) values (ws, uid, trim(p_member_name), 'owner', '#7C5CFF');
  perform public.seed_workspace(ws, uid);
  return ws;
end $$;

create function public.join_workspace(p_code text, p_member_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare ws uuid; uid uuid := (select auth.uid()); cnt int;
  palette text[] := array['#7C5CFF','#FF6B4A','#0EA5A4','#D97706','#DB2777','#2563EB','#059669','#9333EA'];
begin
  if uid is null then raise exception 'Please sign in first'; end if;
  select id into ws from public.workspaces where join_code = upper(trim(p_code));
  if ws is null then raise exception 'That team code was not found'; end if;
  select count(*) into cnt from public.members where workspace_id = ws;
  insert into public.members(workspace_id, user_id, name, color)
  values (ws, uid, trim(p_member_name), palette[(cnt % 8) + 1])
  on conflict (workspace_id, user_id) do nothing;
  return ws;
end $$;

-- ============ client review links (no account needed) ============
create function public.get_review(p_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'asset', to_jsonb(a),
    'brand', jsonb_build_object('id', b.id, 'name', b.name, 'color', b.color, 'tagline', b.tagline),
    'versions', coalesce((select jsonb_agg(to_jsonb(v) order by v.n) from public.versions v where v.asset_id = a.id), '[]'::jsonb),
    'comments', coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at) from public.comments c where c.asset_id = a.id), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name, 'color', m.color, 'title', m.title))
      from public.members m
      where m.workspace_id = a.workspace_id
        and (m.user_id = a.owner_id
             or m.user_id in (select v.by_user from public.versions v where v.asset_id = a.id)
             or m.user_id in (select c.author_id from public.comments c where c.asset_id = a.id))
    ), '[]'::jsonb)
  )
  from public.assets a
  join public.brands b on b.id = a.brand_id
  where p_token is not null and length(p_token) >= 16 and a.share_token = p_token;
$$;

create function public.guest_comment(
  p_token text, p_name text, p_version_id uuid, p_body text,
  p_pin_x real default null, p_pin_y real default null, p_time real default null,
  p_parent uuid default null, p_is_fix boolean default false
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a_id uuid; latest uuid; cid uuid; nm text := trim(p_name);
begin
  select id into a_id from public.assets where p_token is not null and length(p_token) >= 16 and share_token = p_token;
  if a_id is null then raise exception 'This review link is not valid'; end if;
  if nm is null or char_length(nm) not between 1 and 60 then raise exception 'Please enter your name'; end if;
  select id into latest from public.versions where asset_id = a_id order by n desc limit 1;
  if p_version_id is distinct from latest then raise exception 'Comments are closed on older versions'; end if;

  insert into public.comments(asset_id, version_id, author_name, is_client, body, pin_x, pin_y, time_sec, parent_id, is_fix)
  values (a_id, latest, nm, true, trim(p_body), p_pin_x, p_pin_y, p_time, p_parent, coalesce(p_is_fix, false) and p_parent is null)
  returning id into cid;

  if p_parent is null then
    insert into public.events(asset_id, kind, actor_name, is_client, body)
    values (a_id, 'comment', nm, true,
      case when p_is_fix then 'asked for a fix: “' || left(trim(p_body), 60) || '”'
           else 'commented: “' || left(trim(p_body), 60) || '”' end);
  end if;
  return cid;
end $$;

create function public.guest_decide(p_token text, p_name text, p_kind text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a_id uuid; v_id uuid; v_n int; nm text := trim(p_name);
begin
  if p_kind not in ('approved', 'changes', 'rejected') then raise exception 'Unknown decision'; end if;
  select id into a_id from public.assets where p_token is not null and length(p_token) >= 16 and share_token = p_token;
  if a_id is null then raise exception 'This review link is not valid'; end if;
  if nm is null or char_length(nm) not between 1 and 60 then raise exception 'Please enter your name'; end if;
  select id, n into v_id, v_n from public.versions where asset_id = a_id order by n desc limit 1;

  update public.versions
     set decision_kind = p_kind, decision_by = nm, decision_at = now(), decision_note = nullif(trim(p_note), '')
   where id = v_id;
  update public.assets set status = p_kind where id = a_id;
  insert into public.events(asset_id, kind, actor_name, is_client, body)
  values (a_id, p_kind, nm, true,
    case p_kind when 'approved' then 'approved' when 'rejected' then 'rejected' else 'asked for changes on' end
    || ' V' || v_n || coalesce(' — “' || left(nullif(trim(p_note), ''), 60) || '”', ''));
end $$;

-- ============ who may call what ============
revoke execute on function public.seed_workspace(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fill_ws_from_brand() from public, anon, authenticated;
revoke execute on function public.fill_ws_from_asset() from public, anon, authenticated;
revoke execute on function public.check_comment() from public, anon, authenticated;
revoke execute on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
revoke execute on function public.create_workspace(text, text) from public, anon;
revoke execute on function public.join_workspace(text, text) from public, anon;
grant execute on function public.create_workspace(text, text) to authenticated;
grant execute on function public.join_workspace(text, text) to authenticated;
grant execute on function public.get_review(text) to anon, authenticated;
grant execute on function public.guest_comment(text, text, uuid, text, real, real, real, uuid, boolean) to anon, authenticated;
grant execute on function public.guest_decide(text, text, text, text) to anon, authenticated;

-- ============ media storage ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 52428800, array['image/*', 'video/*']);

create policy "team uploads media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "team deletes media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_member(((storage.foldername(name))[1])::uuid));
