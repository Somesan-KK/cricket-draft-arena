-- Phase 1B.5a: Mutual Friends Foundation, Notifications, Claim Lifecycle & Durable Rate Limits
-- Target: willow-pavilion-dev (review before applying; do not auto-execute)
-- Note: Direct browser writes to friendships, notifications, and friend_rate_limits are revoked.
--       All mutations go through Nitro server functions calling service_role-only RPCs.

-- ============================================================================
-- 1. FRIENDSHIPS TABLE (Canonical pair ordering: user_low_id < user_high_id)
-- ============================================================================

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_low_id uuid not null references auth.users (id) on delete cascade,
  user_high_id uuid not null references auth.users (id) on delete cascade,
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  accepted_at timestamptz,
  constraint friendships_distinct_users check (
    user_low_id <> user_high_id and requester_id <> addressee_id
  ),
  constraint friendships_canonical_order check (user_low_id < user_high_id),
  constraint friendships_parties_match_pair check (
    (requester_id = user_low_id and addressee_id = user_high_id)
    or (requester_id = user_high_id and addressee_id = user_low_id)
  ),
  constraint friendships_status_valid check (
    status in ('pending', 'accepted', 'rejected', 'cancelled', 'removed')
  )
);

-- Enforce exactly one relationship record per pair of users (A-B and B-A share one canonical row)
create unique index if not exists friendships_pair_uidx
  on public.friendships (user_low_id, user_high_id);

create index if not exists friendships_requester_status_idx
  on public.friendships (requester_id, status, updated_at desc);

create index if not exists friendships_addressee_status_idx
  on public.friendships (addressee_id, status, updated_at desc);

create index if not exists friendships_low_accepted_idx
  on public.friendships (user_low_id)
  where status = 'accepted';

create index if not exists friendships_high_accepted_idx
  on public.friendships (user_high_id)
  where status = 'accepted';

-- ============================================================================
-- 2. ROW LEVEL SECURITY & TABLE PRIVILEGES FOR FRIENDSHIPS
-- ============================================================================

alter table public.friendships enable row level security;

revoke all on public.friendships from public, anon, authenticated;
grant select on public.friendships to authenticated;

drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own"
  on public.friendships
  for select
  to authenticated
  using (
    (auth.uid() = user_low_id or auth.uid() = user_high_id)
    and status in ('pending', 'accepted')
  );

-- ============================================================================
-- 3. EXTEND NOTIFICATIONS FOR FRIEND REQUESTS & ACCEPTANCES
-- ============================================================================
-- Preserves existing 0002 RLS ("notifications_select_own", "notifications_update_read_own")
-- and column-level privileges (SELECT + UPDATE(read_at) only for authenticated users).

alter table public.notifications
  add column if not exists friendship_id uuid references public.friendships (id) on delete cascade;

alter table public.notifications
  drop constraint if exists notifications_kind_valid;

alter table public.notifications
  add constraint notifications_kind_valid check (
    kind in (
      'match_claim_invite',
      'match_claim_accepted',
      'match_claim_declined',
      'friend_request_received',
      'friend_request_accepted'
    )
  );

alter table public.notifications
  drop constraint if exists notifications_reference_consistent;

alter table public.notifications
  add constraint notifications_reference_consistent check (
    (
      kind in ('match_claim_invite', 'match_claim_accepted', 'match_claim_declined')
      and friendship_id is null
    )
    or (
      kind in ('friend_request_received', 'friend_request_accepted')
      and invitation_id is null
      and friendship_id is not null
    )
  );

create index if not exists notifications_friendship_idx
  on public.notifications (friendship_id)
  where friendship_id is not null;

-- ============================================================================
-- 4. DURABLE SERVER-SIDE RATE LIMITING (service_role ONLY)
-- ============================================================================

create table if not exists public.friend_rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null default now(),
  attempt_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, bucket),
  constraint friend_rate_limits_bucket_valid check (
    bucket in ('username_lookup', 'friend_request')
  ),
  constraint friend_rate_limits_count_non_negative check (attempt_count >= 0)
);

create index if not exists friend_rate_limits_updated_at_idx
  on public.friend_rate_limits (updated_at);

alter table public.friend_rate_limits enable row level security;

-- Zero client access; managed strictly by service_role RPCs
revoke all on public.friend_rate_limits from public, anon, authenticated;

create or replace function public.consume_friend_rate_limit(
  p_user_id uuid,
  p_bucket text
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_max_attempts integer;
  v_window interval;
  v_row public.friend_rate_limits%rowtype;
  v_retry_after integer;
begin
  if p_user_id is null then
    return query select false, 0, 60;
    return;
  end if;

  if p_bucket = 'username_lookup' then
    v_max_attempts := 20;
    v_window := interval '60 seconds';
  elsif p_bucket = 'friend_request' then
    v_max_attempts := 15;
    v_window := interval '60 seconds';
  else
    raise exception 'Invalid friend rate-limit bucket: %', coalesce(p_bucket, '<null>');
  end if;

  if not exists (select 1 from auth.users u where u.id = p_user_id) then
    return query select false, 0, 60;
    return;
  end if;

  -- Upsert initial zero-count bucket safely under concurrency, then lock row for update
  insert into public.friend_rate_limits (
    user_id,
    bucket,
    window_start,
    attempt_count,
    updated_at
  )
  values (
    p_user_id,
    p_bucket,
    v_now,
    0,
    v_now
  )
  on conflict (user_id, bucket) do nothing;

  select * into v_row
  from public.friend_rate_limits rl
  where rl.user_id = p_user_id
    and rl.bucket = p_bucket
  for update;

  if v_row.window_start <= (v_now - v_window) then
    update public.friend_rate_limits
    set window_start = v_now,
        attempt_count = 1,
        updated_at = v_now
    where user_id = p_user_id
      and bucket = p_bucket;

    return query select true, greatest(0, v_max_attempts - 1), 0;
    return;
  end if;

  if v_row.attempt_count >= v_max_attempts then
    v_retry_after := greatest(
      1,
      ceil(extract(epoch from ((v_row.window_start + v_window) - v_now)))::integer
    );
    return query select false, 0, v_retry_after;
    return;
  end if;

  update public.friend_rate_limits
  set attempt_count = v_row.attempt_count + 1,
      updated_at = v_now
  where user_id = p_user_id
    and bucket = p_bucket;

  return query select true, greatest(0, v_max_attempts - (v_row.attempt_count + 1)), 0;
end;
$$;

revoke all on function public.consume_friend_rate_limit(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_friend_rate_limit(uuid, text) to service_role;

-- ============================================================================
-- 5. PAIR LOCK HELPER, FRIENDSHIP CHECK & EXACT USERNAME LOOKUP (service_role)
-- ============================================================================

-- Global lock ordering helper for a canonical user pair (prevents A->B vs B->A and
-- remove_friend vs accept_claim_invitation / create_or_resend_claim_invitation races)
create or replace function public.lock_user_pair(
  p_user_a uuid,
  p_user_b uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_low uuid;
  v_high uuid;
begin
  if p_user_a is null or p_user_b is null then
    return;
  end if;

  v_low := least(p_user_a, p_user_b);
  v_high := greatest(p_user_a, p_user_b);

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('pavilion_pair:' || v_low::text),
    pg_catalog.hashtext(v_high::text)
  );
end;
$$;

revoke all on function public.lock_user_pair(uuid, uuid) from public, anon, authenticated;
grant execute on function public.lock_user_pair(uuid, uuid) to service_role;

create or replace function public.are_users_friends(
  p_user_a uuid,
  p_user_b uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_a is not null
    and p_user_b is not null
    and p_user_a <> p_user_b
    and exists (
      select 1
      from public.friendships f
      where f.user_low_id = least(p_user_a, p_user_b)
        and f.user_high_id = greatest(p_user_a, p_user_b)
        and f.status = 'accepted'
    );
$$;

revoke all on function public.are_users_friends(uuid, uuid) from public, anon, authenticated;
grant execute on function public.are_users_friends(uuid, uuid) to service_role;

-- Exact case-insensitive username lookup (avoids LIKE/ILIKE underscore wildcard issues)
create or replace function public.lookup_profile_by_exact_username(
  p_username text
)
returns table (
  id uuid,
  username text,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url
  from public.profiles p
  where lower(p.username) = lower(regexp_replace(trim(coalesce(p_username, '')), '^@', ''))
  limit 1;
$$;

revoke all on function public.lookup_profile_by_exact_username(text) from public, anon, authenticated;
grant execute on function public.lookup_profile_by_exact_username(text) to service_role;

-- ============================================================================
-- 6. TRUSTED SERVER-ONLY FRIENDSHIP MUTATION RPCs (service_role ONLY)
-- ============================================================================

-- 6.1 Send a friend request (concurrency-safe, creates recipient notification atomically)
create or replace function public.send_friend_request(
  p_requester_id uuid,
  p_addressee_id uuid
)
returns table (
  ok boolean,
  friendship_id uuid,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_low uuid;
  v_high uuid;
  v_now timestamptz := pg_catalog.now();
  v_requester public.profiles%rowtype;
  v_existing public.friendships%rowtype;
  v_id uuid;
begin
  if p_requester_id is null or p_addressee_id is null then
    return query select false, null::uuid, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  if p_requester_id = p_addressee_id then
    return query select false, null::uuid, 'invalid'::text, 'CANNOT_FRIEND_SELF'::text;
    return;
  end if;

  select p.* into v_requester
  from public.profiles p
  where p.id = p_requester_id;

  if not found or not exists (select 1 from public.profiles p where p.id = p_addressee_id) then
    return query select false, null::uuid, 'not_found'::text, 'USER_NOT_FOUND'::text;
    return;
  end if;

  v_low := least(p_requester_id, p_addressee_id);
  v_high := greatest(p_requester_id, p_addressee_id);

  -- Acquire canonical pair lock before taking row locks
  perform public.lock_user_pair(v_low, v_high);

  select * into v_existing
  from public.friendships f
  where f.user_low_id = v_low
    and f.user_high_id = v_high
  for update;

  if not found then
    insert into public.friendships (
      user_low_id,
      user_high_id,
      requester_id,
      addressee_id,
      status,
      created_at,
      updated_at
    )
    values (
      v_low,
      v_high,
      p_requester_id,
      p_addressee_id,
      'pending',
      v_now,
      v_now
    )
    returning id into v_id;

    insert into public.notifications (user_id, kind, friendship_id, payload)
    values (
      p_addressee_id,
      'friend_request_received',
      v_id,
      jsonb_build_object(
        'friendship_id', v_id,
        'actor_user_id', p_requester_id,
        'actor_username', v_requester.username,
        'actor_display_name', v_requester.display_name,
        'actor_avatar_url', v_requester.avatar_url
      )
    );

    return query select true, v_id, 'pending'::text, null::text;
    return;
  end if;

  if v_existing.status = 'accepted' then
    return query select false, v_existing.id, 'accepted'::text, 'ALREADY_FRIENDS'::text;
    return;
  end if;

  if v_existing.status = 'pending' then
    if v_existing.requester_id = p_requester_id then
      return query select false, v_existing.id, 'pending'::text, 'REQUEST_ALREADY_SENT'::text;
    else
      return query select false, v_existing.id, 'pending'::text, 'INCOMING_REQUEST_EXISTS'::text;
    end if;
    return;
  end if;

  -- Reactivate rejected, cancelled, or removed pair as a fresh pending request.
  -- Preserve original created_at; updated_at captures latest request activity.
  update public.friendships
  set requester_id = p_requester_id,
      addressee_id = p_addressee_id,
      status = 'pending',
      responded_at = null,
      accepted_at = null,
      updated_at = v_now
  where id = v_existing.id;

  insert into public.notifications (user_id, kind, friendship_id, payload)
  values (
    p_addressee_id,
    'friend_request_received',
    v_existing.id,
    jsonb_build_object(
      'friendship_id', v_existing.id,
      'actor_user_id', p_requester_id,
      'actor_username', v_requester.username,
      'actor_display_name', v_requester.display_name,
      'actor_avatar_url', v_requester.avatar_url
    )
  );

  return query select true, v_existing.id, 'pending'::text, null::text;
end;
$$;

revoke all on function public.send_friend_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.send_friend_request(uuid, uuid) to service_role;

-- 6.2 Accept an incoming friend request (recipient only; notifies original sender atomically)
create or replace function public.accept_friend_request(
  p_friendship_id uuid,
  p_actor_id uuid
)
returns table (
  ok boolean,
  friendship_id uuid,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_low uuid;
  v_high uuid;
  v_row public.friendships%rowtype;
  v_actor public.profiles%rowtype;
begin
  if p_friendship_id is null or p_actor_id is null then
    return query select false, null::uuid, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select f.user_low_id, f.user_high_id
    into v_low, v_high
  from public.friendships f
  where f.id = p_friendship_id;

  if not found then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  perform public.lock_user_pair(v_low, v_high);

  select * into v_row
  from public.friendships f
  where f.id = p_friendship_id
  for update;

  if not found or v_row.addressee_id is distinct from p_actor_id then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  if v_row.status <> 'pending' then
    return query select false, v_row.id, v_row.status, 'REQUEST_NOT_PENDING'::text;
    return;
  end if;

  update public.friendships
  set status = 'accepted',
      responded_at = v_now,
      accepted_at = v_now,
      updated_at = v_now
  where id = v_row.id;

  select p.* into v_actor
  from public.profiles p
  where p.id = p_actor_id;

  insert into public.notifications (user_id, kind, friendship_id, payload)
  values (
    v_row.requester_id,
    'friend_request_accepted',
    v_row.id,
    jsonb_build_object(
      'friendship_id', v_row.id,
      'actor_user_id', p_actor_id,
      'actor_username', v_actor.username,
      'actor_display_name', v_actor.display_name,
      'actor_avatar_url', v_actor.avatar_url
    )
  );

  return query select true, v_row.id, 'accepted'::text, null::text;
end;
$$;

revoke all on function public.accept_friend_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_friend_request(uuid, uuid) to service_role;

-- 6.3 Reject an incoming friend request (recipient only; intentionally creates no notification)
create or replace function public.reject_friend_request(
  p_friendship_id uuid,
  p_actor_id uuid
)
returns table (
  ok boolean,
  friendship_id uuid,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_low uuid;
  v_high uuid;
  v_row public.friendships%rowtype;
begin
  if p_friendship_id is null or p_actor_id is null then
    return query select false, null::uuid, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select f.user_low_id, f.user_high_id
    into v_low, v_high
  from public.friendships f
  where f.id = p_friendship_id;

  if not found then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  perform public.lock_user_pair(v_low, v_high);

  select * into v_row
  from public.friendships f
  where f.id = p_friendship_id
  for update;

  if not found or v_row.addressee_id is distinct from p_actor_id then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  if v_row.status <> 'pending' then
    return query select false, v_row.id, v_row.status, 'REQUEST_NOT_PENDING'::text;
    return;
  end if;

  update public.friendships
  set status = 'rejected',
      responded_at = v_now,
      accepted_at = null,
      updated_at = v_now
  where id = v_row.id;

  return query select true, v_row.id, 'rejected'::text, null::text;
end;
$$;

revoke all on function public.reject_friend_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reject_friend_request(uuid, uuid) to service_role;

-- 6.4 Cancel an outgoing pending friend request (sender only)
create or replace function public.cancel_friend_request(
  p_friendship_id uuid,
  p_actor_id uuid
)
returns table (
  ok boolean,
  friendship_id uuid,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_low uuid;
  v_high uuid;
  v_row public.friendships%rowtype;
begin
  if p_friendship_id is null or p_actor_id is null then
    return query select false, null::uuid, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select f.user_low_id, f.user_high_id
    into v_low, v_high
  from public.friendships f
  where f.id = p_friendship_id;

  if not found then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  perform public.lock_user_pair(v_low, v_high);

  select * into v_row
  from public.friendships f
  where f.id = p_friendship_id
  for update;

  if not found or v_row.requester_id is distinct from p_actor_id then
    return query select false, null::uuid, 'not_found'::text, 'REQUEST_NOT_FOUND'::text;
    return;
  end if;

  if v_row.status <> 'pending' then
    return query select false, v_row.id, v_row.status, 'REQUEST_NOT_PENDING'::text;
    return;
  end if;

  update public.friendships
  set status = 'cancelled',
      responded_at = v_now,
      accepted_at = null,
      updated_at = v_now
  where id = v_row.id;

  return query select true, v_row.id, 'cancelled'::text, null::text;
end;
$$;

revoke all on function public.cancel_friend_request(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancel_friend_request(uuid, uuid) to service_role;

-- 6.5 Remove an existing accepted friend (either party) and atomically revoke pending claim invitations
create or replace function public.remove_friend(
  p_friendship_id uuid,
  p_actor_id uuid
)
returns table (
  ok boolean,
  friendship_id uuid,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_low uuid;
  v_high uuid;
  v_row public.friendships%rowtype;
begin
  if p_friendship_id is null or p_actor_id is null then
    return query select false, null::uuid, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select f.user_low_id, f.user_high_id
    into v_low, v_high
  from public.friendships f
  where f.id = p_friendship_id;

  if not found then
    return query select false, null::uuid, 'not_found'::text, 'FRIENDSHIP_NOT_FOUND'::text;
    return;
  end if;

  -- Acquire canonical pair lock BEFORE locking friendships/invitations to avoid races & deadlocks
  perform public.lock_user_pair(v_low, v_high);

  select * into v_row
  from public.friendships f
  where f.id = p_friendship_id
  for update;

  if not found or (v_row.user_low_id is distinct from p_actor_id and v_row.user_high_id is distinct from p_actor_id) then
    return query select false, null::uuid, 'not_found'::text, 'FRIENDSHIP_NOT_FOUND'::text;
    return;
  end if;

  if v_row.status <> 'accepted' then
    return query select false, v_row.id, v_row.status, 'NOT_FRIENDS'::text;
    return;
  end if;

  update public.friendships
  set status = 'removed',
      accepted_at = null,
      updated_at = v_now
  where id = v_row.id;

  -- Immediately revoke any pending claim invitations between the two users in either direction
  update public.match_claim_invitations inv
  set status = 'revoked',
      responded_at = v_now,
      updated_at = v_now
  where inv.status = 'pending'
    and (
      (inv.host_user_id = v_row.user_low_id and inv.recipient_user_id = v_row.user_high_id)
      or (inv.host_user_id = v_row.user_high_id and inv.recipient_user_id = v_row.user_low_id)
    );

  return query select true, v_row.id, 'removed'::text, null::text;
end;
$$;

revoke all on function public.remove_friend(uuid, uuid) from public, anon, authenticated;
grant execute on function public.remove_friend(uuid, uuid) to service_role;

-- ============================================================================
-- 7. ENFORCE MUTUAL FRIENDSHIP ON CLAIM INVITATION CREATE & ACCEPT (Update 0002 RPCs)
-- ============================================================================

create or replace function public.create_or_resend_claim_invitation(
  p_host_user_id uuid,
  p_scope text,
  p_target_id uuid,
  p_seat_index smallint,
  p_recipient_user_id uuid,
  p_notification_payload jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_tournament public.tournaments%rowtype;
  v_seat_user_id uuid;
  v_seat_kind text;
  v_inv_id uuid;
begin
  if p_host_user_id is null or p_recipient_user_id is null or p_target_id is null or p_seat_index is null then
    raise exception 'Host, recipient, target ID, and seat index are required';
  end if;
  if p_host_user_id = p_recipient_user_id then
    raise exception 'Host cannot invite themselves';
  end if;
  if p_scope not in ('match', 'tournament') then
    raise exception 'Invalid invitation scope: %', p_scope;
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_recipient_user_id) then
    raise exception 'Recipient profile does not exist';
  end if;

  -- Serialize against concurrent remove_friend on the same user pair
  perform public.lock_user_pair(p_host_user_id, p_recipient_user_id);

  -- Enforce mutual accepted friendship before allowing claim invitation
  if not public.are_users_friends(p_host_user_id, p_recipient_user_id) then
    raise exception 'Claim invitations can only be sent to accepted friends';
  end if;

  if p_scope = 'match' then
    select * into v_match
    from public.matches m
    where m.id = p_target_id
    for update;

    if not found then
      raise exception 'Match not found';
    end if;
    if v_match.host_user_id is distinct from p_host_user_id then
      raise exception 'Only the match host can create invitations';
    end if;
    if v_match.tournament_id is not null then
      raise exception 'Tournament matches must use tournament-scope invitations';
    end if;

    select mp.user_id, mp.participant_kind
      into v_seat_user_id, v_seat_kind
    from public.match_participants mp
    where mp.match_id = p_target_id
      and mp.seat_index = p_seat_index
    for update;

    if not found then
      raise exception 'Participant seat not found';
    end if;
    if v_seat_kind <> 'local_guest' or v_seat_user_id is not null then
      raise exception 'This participant seat is already claimed or belongs to the host';
    end if;
  else
    select * into v_tournament
    from public.tournaments t
    where t.id = p_target_id
    for update;

    if not found then
      raise exception 'Tournament not found';
    end if;
    if v_tournament.host_user_id is distinct from p_host_user_id then
      raise exception 'Only the tournament host can create invitations';
    end if;

    select ts.user_id, ts.participant_kind
      into v_seat_user_id, v_seat_kind
    from public.tournament_seats ts
    where ts.tournament_id = p_target_id
      and ts.seat_index = p_seat_index
    for update;

    if not found then
      raise exception 'Tournament seat not found';
    end if;
    if v_seat_kind <> 'local_guest' or v_seat_user_id is not null then
      raise exception 'This tournament seat is already claimed or belongs to the host';
    end if;
  end if;

  -- Deterministic lookup: prioritize pending, then most recent expired; never reactivate declined/revoked/accepted
  select inv.id
    into v_inv_id
  from public.match_claim_invitations inv
  where inv.scope = p_scope
    and (
      (p_scope = 'match' and inv.match_id = p_target_id)
      or (p_scope = 'tournament' and inv.tournament_id = p_target_id)
    )
    and inv.seat_index = p_seat_index
    and inv.recipient_user_id = p_recipient_user_id
    and inv.status in ('pending', 'expired')
  order by
    case when inv.status = 'pending' then 0 else 1 end asc,
    inv.updated_at desc,
    inv.created_at desc
  limit 1
  for update;

  if v_inv_id is not null then
    update public.match_claim_invitations
    set status = 'pending',
        expires_at = pg_catalog.now() + interval '7 days',
        responded_at = null,
        resend_count = resend_count + 1,
        updated_at = pg_catalog.now()
    where id = v_inv_id;
  else
    insert into public.match_claim_invitations (
      scope,
      match_id,
      tournament_id,
      seat_index,
      host_user_id,
      recipient_user_id,
      status,
      expires_at
    )
    values (
      p_scope,
      case when p_scope = 'match' then p_target_id else null end,
      case when p_scope = 'tournament' then p_target_id else null end,
      p_seat_index,
      p_host_user_id,
      p_recipient_user_id,
      'pending',
      pg_catalog.now() + interval '7 days'
    )
    returning id into v_inv_id;
  end if;

  insert into public.notifications (user_id, kind, invitation_id, payload)
  values (
    p_recipient_user_id,
    'match_claim_invite',
    v_inv_id,
    coalesce(p_notification_payload, '{}'::jsonb)
  );

  return v_inv_id;
end;
$$;

revoke all on function public.create_or_resend_claim_invitation(
  uuid, text, uuid, smallint, uuid, jsonb
) from public, anon, authenticated;
grant execute on function public.create_or_resend_claim_invitation(
  uuid, text, uuid, smallint, uuid, jsonb
) to service_role;

-- Update accept_claim_invitation from 0002 to serialize with remove_friend and require
-- an active mutual accepted friendship at acceptance time.
create or replace function public.accept_claim_invitation(
  p_invitation_id uuid,
  p_recipient_user_id uuid
)
returns table (
  ok boolean,
  status text,
  error_code text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pair_host uuid;
  v_pair_recipient uuid;
  v_inv public.match_claim_invitations%rowtype;
  v_updated_count integer;
  v_expected_match_count integer;
  v_seat_row public.tournament_seats%rowtype;
begin
  if p_invitation_id is null or p_recipient_user_id is null then
    return query select false, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select inv.host_user_id, inv.recipient_user_id
    into v_pair_host, v_pair_recipient
  from public.match_claim_invitations inv
  where inv.id = p_invitation_id;

  if not found or v_pair_recipient is distinct from p_recipient_user_id then
    return query select false, 'not_found'::text, 'INVITATION_NOT_FOUND'::text;
    return;
  end if;

  -- Acquire canonical pair lock BEFORE taking row locks to prevent remove_friend races
  if v_pair_host is not null then
    perform public.lock_user_pair(v_pair_host, v_pair_recipient);
  end if;

  select * into v_inv
  from public.match_claim_invitations inv
  where inv.id = p_invitation_id
  for update;

  if not found or v_inv.recipient_user_id is distinct from p_recipient_user_id then
    return query select false, 'not_found'::text, 'INVITATION_NOT_FOUND'::text;
    return;
  end if;

  if v_inv.status <> 'pending' then
    return query select false, v_inv.status, 'INVITATION_NOT_PENDING'::text;
    return;
  end if;

  if v_inv.expires_at <= pg_catalog.now() then
    update public.match_claim_invitations
    set status = 'expired',
        updated_at = pg_catalog.now()
    where id = v_inv.id;

    return query select false, 'expired'::text, 'INVITATION_EXPIRED'::text;
    return;
  end if;

  if v_inv.host_user_id is not distinct from p_recipient_user_id then
    return query select false, v_inv.status, 'CANNOT_CLAIM_OWN_HOST_SEAT'::text;
    return;
  end if;

  -- Mutual friendship must still be active at acceptance time
  if v_inv.host_user_id is null
     or not public.are_users_friends(v_inv.host_user_id, p_recipient_user_id) then
    return query select false, v_inv.status, 'NOT_FRIENDS'::text;
    return;
  end if;

  if v_inv.scope = 'match' then
    if exists (
      select 1
      from public.match_participants mp
      where mp.match_id = v_inv.match_id
        and mp.user_id = p_recipient_user_id
    ) then
      return query select false, v_inv.status, 'USER_ALREADY_IN_MATCH'::text;
      return;
    end if;

    update public.match_participants
    set user_id = p_recipient_user_id,
        participant_kind = 'registered_claimed',
        claimed_at = pg_catalog.now()
    where match_id = v_inv.match_id
      and seat_index = v_inv.seat_index
      and participant_kind = 'local_guest'
      and user_id is null;

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> 1 then
      return query select false, v_inv.status, 'SEAT_ALREADY_CLAIMED'::text;
      return;
    end if;

    update public.match_claim_invitations
    set status = 'revoked',
        responded_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    where scope = 'match'
      and match_id = v_inv.match_id
      and seat_index = v_inv.seat_index
      and status = 'pending'
      and id <> v_inv.id;
  else
    -- Lock tournament and all its seats
    perform 1
    from public.tournaments t
    where t.id = v_inv.tournament_id
    for update;

    select * into v_seat_row
    from public.tournament_seats ts
    where ts.tournament_id = v_inv.tournament_id
      and ts.seat_index = v_inv.seat_index
    for update;

    if not found or v_seat_row.participant_kind <> 'local_guest' or v_seat_row.user_id is not null then
      return query select false, v_inv.status, 'SEAT_ALREADY_CLAIMED'::text;
      return;
    end if;

    if exists (
      select 1
      from public.tournament_seats ts
      where ts.tournament_id = v_inv.tournament_id
        and ts.user_id = p_recipient_user_id
    ) then
      return query select false, v_inv.status, 'USER_ALREADY_IN_TOURNAMENT'::text;
      return;
    end if;

    -- Lock and validate all already-saved matches in this tournament
    select count(*)
      into v_expected_match_count
    from public.matches m
    where m.tournament_id = v_inv.tournament_id;

    if v_expected_match_count < 1 then
      raise exception 'Tournament % has no saved matches to claim', v_inv.tournament_id;
    end if;

    -- Lock corresponding participant rows and verify none are missing or inconsistent
    if (
      select count(*)
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where m.tournament_id = v_inv.tournament_id
        and mp.seat_index = v_inv.seat_index
        and mp.participant_kind = 'local_guest'
        and mp.user_id is null
    ) <> v_expected_match_count then
      raise exception 'Tournament % has missing or inconsistent participant rows for seat %', v_inv.tournament_id, v_inv.seat_index;
    end if;

    update public.tournament_seats
    set user_id = p_recipient_user_id,
        participant_kind = 'registered_claimed',
        claimed_at = pg_catalog.now()
    where id = v_seat_row.id
      and participant_kind = 'local_guest'
      and user_id is null;

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> 1 then
      raise exception 'Failed to claim tournament seat %', v_inv.seat_index;
    end if;

    -- Propagate claim atomically to all existing matches in this tournament
    update public.match_participants mp
    set user_id = p_recipient_user_id,
        participant_kind = 'registered_claimed',
        claimed_at = pg_catalog.now()
    from public.matches m
    where mp.match_id = m.id
      and m.tournament_id = v_inv.tournament_id
      and mp.seat_index = v_inv.seat_index
      and mp.participant_kind = 'local_guest'
      and mp.user_id is null;

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> v_expected_match_count then
      raise exception 'Partial tournament claim detected (expected %, updated %)', v_expected_match_count, v_updated_count;
    end if;

    update public.match_claim_invitations
    set status = 'revoked',
        responded_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    where scope = 'tournament'
      and tournament_id = v_inv.tournament_id
      and seat_index = v_inv.seat_index
      and status = 'pending'
      and id <> v_inv.id;
  end if;

  update public.match_claim_invitations
  set status = 'accepted',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where id = v_inv.id;

  if v_inv.host_user_id is not null then
    insert into public.notifications (user_id, kind, invitation_id, payload)
    values (
      v_inv.host_user_id,
      'match_claim_accepted',
      v_inv.id,
      jsonb_build_object(
        'scope', v_inv.scope,
        'seat_index', v_inv.seat_index,
        'recipient_user_id', p_recipient_user_id
      )
    );
  end if;

  return query select true, 'accepted'::text, null::text;
end;
$$;

revoke all on function public.accept_claim_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.accept_claim_invitation(uuid, uuid) to service_role;
