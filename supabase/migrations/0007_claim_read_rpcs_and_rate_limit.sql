-- Phase 1B.5b.2.2.2: Narrow Claim Party Profile Read RPC & Durable Claim Invite Rate Limit
-- Target: willow-pavilion-dev (review before applying; do not auto-execute)
-- Note: Preserves zero direct SELECT privileges for service_role on profiles, invitations,
--       and friend_rate_limits. Extends existing durable rate limiter without redesigning it.

-- ============================================================================
-- 1. NARROW CLAIM PARTY PROFILE READ RPC (service_role ONLY)
-- ============================================================================

create or replace function public.get_claim_party_profiles_for_user(
  p_user_id uuid,
  p_invitation_ids uuid[]
)
returns table (
  invitation_id uuid,
  counterparty_user_id uuid,
  username text,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    inv.id as invitation_id,
    op.id as counterparty_user_id,
    op.username,
    op.display_name,
    op.avatar_url
  from public.match_claim_invitations inv
  join public.profiles op
    on op.id = case
      when inv.host_user_id = p_user_id then inv.recipient_user_id
      else inv.host_user_id
    end
  where p_user_id is not null
    and p_invitation_ids is not null
    and pg_catalog.cardinality(p_invitation_ids) > 0
    and exists (
      select 1
      from public.profiles self_p
      where self_p.id = p_user_id
    )
    and inv.id = any (p_invitation_ids)
    and (inv.host_user_id = p_user_id or inv.recipient_user_id = p_user_id);
$$;

revoke all on function public.get_claim_party_profiles_for_user(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.get_claim_party_profiles_for_user(uuid, uuid[]) to service_role;

-- ============================================================================
-- 2. EXTEND DURABLE RATE LIMITER FOR CLAIM INVITATIONS (10 attempts / 60s)
-- ============================================================================

alter table public.friend_rate_limits
  drop constraint if exists friend_rate_limits_bucket_valid;

alter table public.friend_rate_limits
  add constraint friend_rate_limits_bucket_valid check (
    bucket in ('username_lookup', 'friend_request', 'claim_invite')
  );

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
  elsif p_bucket = 'claim_invite' then
    v_max_attempts := 10;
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
