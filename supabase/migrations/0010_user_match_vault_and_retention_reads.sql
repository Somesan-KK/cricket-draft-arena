-- Phase 1B.8.3: Personal Match Vault, Recent 3 & Shared Preservation Backend
-- Target: willow-pavilion-dev (kqgcbsmjrmsciamikofq) ONLY
-- Note: Automatic cleanup is NOT implemented or enabled in this migration.

-- ============================================================================
-- 1. PERSONAL MATCH VAULT TABLE, INDEXES, CONSTRAINTS & RLS
-- ============================================================================

create table if not exists public.user_match_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slot_number smallint not null,
  scope text not null,
  match_id uuid references public.matches (id) on delete cascade,
  tournament_id uuid references public.tournaments (id) on delete cascade,
  saved_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint user_match_vault_slot_range check (slot_number between 1 and 3),
  constraint user_match_vault_scope_valid check (scope in ('match', 'tournament')),
  constraint user_match_vault_target_consistent check (
    (scope = 'match' and match_id is not null and tournament_id is null)
    or (scope = 'tournament' and tournament_id is not null and match_id is null)
  )
);

-- At most one entry per slot per user
create unique index if not exists user_match_vault_user_slot_uidx
  on public.user_match_vault (user_id, slot_number);

-- Prevent saving the same match or tournament twice in different slots for the same user
create unique index if not exists user_match_vault_user_match_uidx
  on public.user_match_vault (user_id, match_id)
  where match_id is not null;

create unique index if not exists user_match_vault_user_tournament_uidx
  on public.user_match_vault (user_id, tournament_id)
  where tournament_id is not null;

-- Reverse lookup indexes for shared preservation & future cleanup checks
create index if not exists user_match_vault_match_idx
  on public.user_match_vault (match_id)
  where match_id is not null;

create index if not exists user_match_vault_tournament_idx
  on public.user_match_vault (tournament_id)
  where tournament_id is not null;

-- Supporting retention indexes on matches
create index if not exists matches_created_id_desc_idx
  on public.matches (created_at desc, id desc);

create index if not exists matches_tournament_id_idx
  on public.matches (tournament_id)
  where tournament_id is not null;

alter table public.user_match_vault enable row level security;
revoke all on public.user_match_vault from public, anon, authenticated;
grant select on public.user_match_vault to authenticated;

drop policy if exists "user_match_vault_select_own" on public.user_match_vault;
create policy "user_match_vault_select_own"
  on public.user_match_vault
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. DATABASE-LEVEL TARGET VALIDITY TRIGGER
-- ============================================================================

create or replace function public.validate_user_match_vault_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_tournament public.tournaments%rowtype;
  v_t_match_count integer;
begin
  if new.scope = 'match' then
    select *
      into v_match
    from public.matches m
    where m.id = new.match_id;

    if not found then
      raise exception 'Vault match % does not exist', new.match_id;
    end if;

    if v_match.mode <> 'quick' or v_match.tournament_id is not null then
      raise exception 'Individual tournament matches cannot be saved directly to the Vault';
    end if;

    if v_match.winner_seat_index is null or v_match.participant_count < 2 then
      raise exception 'Match % is not a valid completed match', new.match_id;
    end if;
  elsif new.scope = 'tournament' then
    select *
      into v_tournament
    from public.tournaments t
    where t.id = new.tournament_id;

    if not found then
      raise exception 'Vault tournament % does not exist', new.tournament_id;
    end if;

    if v_tournament.status <> 'completed' or v_tournament.champion_seat_index is null then
      raise exception 'Only completed tournaments can be saved to the Vault';
    end if;

    select count(*)::integer
      into v_t_match_count
    from public.matches m
    where m.tournament_id = new.tournament_id
      and m.tournament_match_index in (1, 2, 3);

    if v_t_match_count <> 3 then
      raise exception 'Tournament % must have all 3 completed matches before Vault save', new.tournament_id;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.validate_user_match_vault_target() from public, anon, authenticated;

drop trigger if exists trg_validate_user_match_vault_target on public.user_match_vault;
create trigger trg_validate_user_match_vault_target
  before insert or update on public.user_match_vault
  for each row
  execute function public.validate_user_match_vault_target();

-- ============================================================================
-- 3. VAULT WRITE RPCs (service_role ONLY, DETERMINISTIC LOCK ORDER)
-- Canonical lock order:
--   1. public.tournaments (id ASC) FOR SHARE
--   2. public.matches (id ASC) FOR SHARE
--   3. public.user_match_vault (user_id, slot_number) FOR UPDATE
-- ============================================================================

create or replace function public.save_to_match_vault(
  p_user_id uuid,
  p_slot_number smallint,
  p_scope text,
  p_target_id uuid,
  p_replace_existing boolean default false
)
returns table (
  ok boolean,
  status text,
  error_code text,
  replaced_scope text,
  replaced_target_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_slot public.user_match_vault%rowtype;
  v_old_tournament_id uuid;
  v_old_match_id uuid;
  v_lock_tournament_ids uuid[] := '{}';
  v_lock_match_ids uuid[] := '{}';
  v_match public.matches%rowtype;
  v_tournament public.tournaments%rowtype;
  v_t_match_count integer;
  v_is_participant boolean := false;
  v_duplicate_slot smallint;
  v_replaced_scope text := null;
  v_replaced_target_id uuid := null;
begin
  if p_user_id is null or p_target_id is null then
    return query select false, 'invalid'::text, 'ACTION_ERROR'::text, null::text, null::uuid;
    return;
  end if;

  if p_slot_number is null or p_slot_number not between 1 and 3 then
    return query select false, 'invalid_slot'::text, 'INVALID_SLOT'::text, null::text, null::uuid;
    return;
  end if;

  if p_scope is null or p_scope not in ('match', 'tournament') then
    return query select false, 'invalid_scope'::text, 'INVALID_SCOPE'::text, null::text, null::uuid;
    return;
  end if;

  -- Peek current slot state to include displaced target in deterministic lock set
  select v.scope, v.match_id, v.tournament_id
    into v_replaced_scope, v_old_match_id, v_old_tournament_id
  from public.user_match_vault v
  where v.user_id = p_user_id
    and v.slot_number = p_slot_number;

  if p_scope = 'tournament' then
    v_lock_tournament_ids := array_append(v_lock_tournament_ids, p_target_id);
  else
    v_lock_match_ids := array_append(v_lock_match_ids, p_target_id);
  end if;

  if v_old_tournament_id is not null then
    v_lock_tournament_ids := array_append(v_lock_tournament_ids, v_old_tournament_id);
  end if;
  if v_old_match_id is not null then
    v_lock_match_ids := array_append(v_lock_match_ids, v_old_match_id);
  end if;

  -- 1. Lock tournaments in deterministic ID order (FOR SHARE)
  if coalesce(array_length(v_lock_tournament_ids, 1), 0) > 0 then
    perform 1
    from public.tournaments t
    where t.id = any(v_lock_tournament_ids)
    order by t.id asc
    for share;

    -- Include child matches of locked tournaments in deterministic match lock set
    select coalesce(array_agg(distinct m.id), v_lock_match_ids)
      into v_lock_match_ids
    from (
      select unnest(v_lock_match_ids) as id
      union
      select m2.id
      from public.matches m2
      where m2.tournament_id = any(v_lock_tournament_ids)
    ) m;
  end if;

  -- 2. Lock matches in deterministic ID order (FOR SHARE)
  if coalesce(array_length(v_lock_match_ids, 1), 0) > 0 then
    perform 1
    from public.matches m
    where m.id = any(v_lock_match_ids)
    order by m.id asc
    for share;
  end if;

  -- 3. Lock target slot row FOR UPDATE after target locks
  select *
    into v_existing_slot
  from public.user_match_vault v
  where v.user_id = p_user_id
    and v.slot_number = p_slot_number
  for update;

  -- Validate new target eligibility
  if p_scope = 'match' then
    select *
      into v_match
    from public.matches m
    where m.id = p_target_id;

    if not found then
      return query select false, 'not_found'::text, 'MATCH_NOT_FOUND'::text, null::text, null::uuid;
      return;
    end if;

    if v_match.mode <> 'quick' or v_match.tournament_id is not null then
      return query select false, 'invalid_target'::text, 'TOURNAMENT_MATCH_REQUIRES_TOURNAMENT_SAVE'::text, null::text, null::uuid;
      return;
    end if;

    if v_match.winner_seat_index is null or v_match.participant_count < 2 then
      return query select false, 'not_eligible'::text, 'MATCH_NOT_ELIGIBLE'::text, null::text, null::uuid;
      return;
    end if;

    select exists (
      select 1
      from public.match_participants mp
      where mp.match_id = p_target_id
        and mp.user_id = p_user_id
        and mp.participant_kind in ('registered_host', 'registered_claimed')
    ) into v_is_participant;

    if not v_is_participant then
      return query select false, 'forbidden'::text, 'USER_NOT_PARTICIPANT'::text, null::text, null::uuid;
      return;
    end if;

    select v.slot_number
      into v_duplicate_slot
    from public.user_match_vault v
    where v.user_id = p_user_id
      and v.match_id = p_target_id
      and v.slot_number <> p_slot_number;

    if v_duplicate_slot is not null then
      return query select false, 'duplicate'::text, 'ALREADY_IN_VAULT'::text, null::text, null::uuid;
      return;
    end if;
  else
    select *
      into v_tournament
    from public.tournaments t
    where t.id = p_target_id;

    if not found then
      return query select false, 'not_found'::text, 'TOURNAMENT_NOT_FOUND'::text, null::text, null::uuid;
      return;
    end if;

    if v_tournament.status <> 'completed' or v_tournament.champion_seat_index is null then
      return query select false, 'not_completed'::text, 'TOURNAMENT_NOT_COMPLETED'::text, null::text, null::uuid;
      return;
    end if;

    select count(*)::integer
      into v_t_match_count
    from public.matches m
    where m.tournament_id = p_target_id
      and m.tournament_match_index in (1, 2, 3);

    if v_t_match_count <> 3 then
      return query select false, 'not_completed'::text, 'TOURNAMENT_NOT_COMPLETED'::text, null::text, null::uuid;
      return;
    end if;

    select exists (
      select 1
      from public.tournament_seats ts
      where ts.tournament_id = p_target_id
        and ts.user_id = p_user_id
        and ts.participant_kind in ('registered_host', 'registered_claimed')
    ) into v_is_participant;

    if not v_is_participant then
      return query select false, 'forbidden'::text, 'USER_NOT_PARTICIPANT'::text, null::text, null::uuid;
      return;
    end if;

    select v.slot_number
      into v_duplicate_slot
    from public.user_match_vault v
    where v.user_id = p_user_id
      and v.tournament_id = p_target_id
      and v.slot_number <> p_slot_number;

    if v_duplicate_slot is not null then
      return query select false, 'duplicate'::text, 'ALREADY_IN_VAULT'::text, null::text, null::uuid;
      return;
    end if;
  end if;

  if v_existing_slot.id is not null then
    -- Idempotent re-save of same target in same slot
    if v_existing_slot.scope = p_scope
       and ((p_scope = 'match' and v_existing_slot.match_id = p_target_id)
            or (p_scope = 'tournament' and v_existing_slot.tournament_id = p_target_id)) then
      return query select true, 'already_saved'::text, null::text, null::text, null::uuid;
      return;
    end if;

    if not coalesce(p_replace_existing, false) then
      return query select false, 'occupied'::text, 'SLOT_OCCUPIED'::text, v_existing_slot.scope, coalesce(v_existing_slot.match_id, v_existing_slot.tournament_id);
      return;
    end if;

    v_replaced_scope := v_existing_slot.scope;
    v_replaced_target_id := coalesce(v_existing_slot.match_id, v_existing_slot.tournament_id);

    update public.user_match_vault as v
    set scope = p_scope,
        match_id = case when p_scope = 'match' then p_target_id else null end,
        tournament_id = case when p_scope = 'tournament' then p_target_id else null end,
        saved_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    where v.id = v_existing_slot.id;

    return query select true, 'replaced'::text, null::text, v_replaced_scope, v_replaced_target_id;
    return;
  end if;

  insert into public.user_match_vault (
    user_id,
    slot_number,
    scope,
    match_id,
    tournament_id
  )
  values (
    p_user_id,
    p_slot_number,
    p_scope,
    case when p_scope = 'match' then p_target_id else null end,
    case when p_scope = 'tournament' then p_target_id else null end
  );

  return query select true, 'saved'::text, null::text, null::text, null::uuid;
end;
$$;

revoke all on function public.save_to_match_vault(uuid, smallint, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.save_to_match_vault(uuid, smallint, text, uuid, boolean) to service_role;

create or replace function public.remove_from_match_vault(
  p_user_id uuid,
  p_slot_number smallint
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
  v_deleted_count integer;
begin
  if p_user_id is null then
    return query select false, 'invalid'::text, 'ACTION_ERROR'::text;
    return;
  end if;

  if p_slot_number is null or p_slot_number not between 1 and 3 then
    return query select false, 'invalid_slot'::text, 'INVALID_SLOT'::text;
    return;
  end if;

  delete from public.user_match_vault as v
  where v.user_id = p_user_id
    and v.slot_number = p_slot_number;

  get diagnostics v_deleted_count = row_count;
  if v_deleted_count = 0 then
    return query select true, 'already_empty'::text, null::text;
    return;
  end if;

  return query select true, 'removed'::text, null::text;
end;
$$;

revoke all on function public.remove_from_match_vault(uuid, smallint) from public, anon, authenticated;
grant execute on function public.remove_from_match_vault(uuid, smallint) to service_role;

-- ============================================================================
-- 4. VAULT READ & RETENTION OVERVIEW RPCs (service_role ONLY)
-- ============================================================================

create or replace function public.get_user_match_vault(
  p_user_id uuid
)
returns table (
  slot_number smallint,
  is_empty boolean,
  scope text,
  target_id uuid,
  saved_at timestamptz,
  created_at timestamptz,
  completed_at timestamptz,
  participant_count smallint,
  user_score numeric(12,2),
  user_rank integer,
  user_won boolean,
  winner_name text,
  user_display_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  with slots as (
    select gs::smallint as slot_number
    from pg_catalog.generate_series(1, 3) as gs
  ),
  match_summaries as (
    select
      m.id as match_id,
      m.created_at,
      m.participant_count,
      my_mp.final_score::numeric(12,2) as user_score,
      my_mp.rank::integer as user_rank,
      my_mp.is_winner as user_won,
      my_mp.display_name as user_display_name,
      win_mp.display_name as winner_name
    from public.user_match_vault v
    join public.matches m on m.id = v.match_id
    join public.match_participants my_mp
      on my_mp.match_id = m.id
     and my_mp.user_id = p_user_id
    left join public.match_participants win_mp
      on win_mp.match_id = m.id
     and win_mp.seat_index = m.winner_seat_index
    where v.user_id = p_user_id
      and v.scope = 'match'
  ),
  tourn_seat_totals as (
    select
      t.id as tournament_id,
      mp.seat_index,
      sum(mp.final_score)::numeric(12,2) as cumulative_score,
      max(mp.display_name) as seat_display_name
    from public.user_match_vault v
    join public.tournaments t on t.id = v.tournament_id
    join public.matches m on m.tournament_id = t.id
    join public.match_participants mp on mp.match_id = m.id
    where v.user_id = p_user_id
      and v.scope = 'tournament'
    group by t.id, mp.seat_index
  ),
  tourn_ranked as (
    select
      tst.tournament_id,
      tst.seat_index,
      tst.cumulative_score,
      tst.seat_display_name,
      rank() over (
        partition by tst.tournament_id
        order by tst.cumulative_score desc
      )::integer as tourn_rank
    from tourn_seat_totals tst
  ),
  tourn_summaries as (
    select
      t.id as tournament_id,
      t.created_at,
      t.completed_at,
      t.participant_count,
      my_tr.cumulative_score as user_score,
      my_tr.tourn_rank as user_rank,
      (t.champion_seat_index is not null and t.champion_seat_index = ts.seat_index) as user_won,
      champ_tr.seat_display_name as winner_name,
      ts.display_name as user_display_name
    from public.user_match_vault v
    join public.tournaments t on t.id = v.tournament_id
    join public.tournament_seats ts
      on ts.tournament_id = t.id
     and ts.user_id = p_user_id
    left join tourn_ranked my_tr
      on my_tr.tournament_id = t.id
     and my_tr.seat_index = ts.seat_index
    left join tourn_ranked champ_tr
      on champ_tr.tournament_id = t.id
     and champ_tr.seat_index = t.champion_seat_index
    where v.user_id = p_user_id
      and v.scope = 'tournament'
  )
  select
    s.slot_number,
    (v.id is null) as is_empty,
    v.scope,
    coalesce(v.match_id, v.tournament_id) as target_id,
    v.saved_at,
    coalesce(ms.created_at, ts2.created_at) as created_at,
    ts2.completed_at,
    coalesce(ms.participant_count, ts2.participant_count) as participant_count,
    coalesce(ms.user_score, ts2.user_score) as user_score,
    coalesce(ms.user_rank, ts2.user_rank) as user_rank,
    coalesce(ms.user_won, ts2.user_won) as user_won,
    coalesce(ms.winner_name, ts2.winner_name) as winner_name,
    coalesce(ms.user_display_name, ts2.user_display_name) as user_display_name
  from slots s
  left join public.user_match_vault v
    on v.user_id = p_user_id
   and v.slot_number = s.slot_number
  left join match_summaries ms on ms.match_id = v.match_id
  left join tourn_summaries ts2 on ts2.tournament_id = v.tournament_id
  where p_user_id is not null
  order by s.slot_number asc;
$$;

revoke all on function public.get_user_match_vault(uuid) from public, anon, authenticated;
grant execute on function public.get_user_match_vault(uuid) to service_role;

create or replace function public.get_user_retention_overview(
  p_user_id uuid
)
returns table (
  section text,
  target_id uuid,
  mode text,
  tournament_id uuid,
  tournament_match_index smallint,
  created_at timestamptz,
  completed_at timestamptz,
  participant_count smallint,
  role_count integer,
  winner_name text,
  user_display_name text,
  user_crest_id text,
  user_participant_kind text,
  user_score numeric(12,2),
  user_skill_score numeric(6,2),
  user_rank integer,
  user_won boolean,
  is_host boolean,
  preserved_by_participant boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with recent_3 as (
    select
      m.id as match_id,
      m.mode,
      m.tournament_id,
      m.tournament_match_index,
      m.created_at,
      m.participant_count,
      coalesce(array_length(m.role_ids, 1), 0)::integer as role_count,
      m.host_user_id,
      m.winner_seat_index,
      mp.display_name as user_display_name,
      mp.crest_id as user_crest_id,
      mp.participant_kind as user_participant_kind,
      mp.final_score::numeric(12,2) as user_score,
      mp.skill_score::numeric(6,2) as user_skill_score,
      mp.rank::integer as user_rank,
      mp.is_winner as user_won
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    where p_user_id is not null
      and mp.user_id = p_user_id
      and mp.participant_kind in ('registered_host', 'registered_claimed')
    order by m.created_at desc, m.id desc
    limit 3
  ),
  own_vault_matches as (
    select v.match_id
    from public.user_match_vault v
    where v.user_id = p_user_id
      and v.match_id is not null
  ),
  own_vault_tournaments as (
    select v.tournament_id
    from public.user_match_vault v
    where v.user_id = p_user_id
      and v.tournament_id is not null
  ),
  recent_rows as (
    select
      'recent_match'::text as section,
      r.match_id as target_id,
      r.mode,
      r.tournament_id,
      r.tournament_match_index,
      r.created_at,
      null::timestamptz as completed_at,
      r.participant_count,
      r.role_count,
      win_mp.display_name as winner_name,
      r.user_display_name,
      r.user_crest_id,
      r.user_participant_kind,
      r.user_score,
      r.user_skill_score,
      r.user_rank,
      r.user_won,
      (r.host_user_id = p_user_id or r.user_participant_kind = 'registered_host') as is_host,
      false as preserved_by_participant
    from recent_3 r
    left join public.match_participants win_mp
      on win_mp.match_id = r.match_id
     and win_mp.seat_index = r.winner_seat_index
  ),
  preserved_quick_rows as (
    select
      'preserved_match'::text as section,
      m.id as target_id,
      m.mode,
      null::uuid as tournament_id,
      null::smallint as tournament_match_index,
      m.created_at,
      null::timestamptz as completed_at,
      m.participant_count,
      coalesce(array_length(m.role_ids, 1), 0)::integer as role_count,
      win_mp.display_name as winner_name,
      mp.display_name as user_display_name,
      mp.crest_id as user_crest_id,
      mp.participant_kind as user_participant_kind,
      mp.final_score::numeric(12,2) as user_score,
      mp.skill_score::numeric(6,2) as user_skill_score,
      mp.rank::integer as user_rank,
      mp.is_winner as user_won,
      (m.host_user_id = p_user_id or mp.participant_kind = 'registered_host') as is_host,
      true as preserved_by_participant
    from public.match_participants mp
    join public.matches m on m.id = mp.match_id
    left join public.match_participants win_mp
      on win_mp.match_id = m.id
     and win_mp.seat_index = m.winner_seat_index
    where p_user_id is not null
      and mp.user_id = p_user_id
      and mp.participant_kind in ('registered_host', 'registered_claimed')
      and m.mode = 'quick'
      and not exists (select 1 from recent_3 r where r.match_id = m.id)
      and not exists (select 1 from own_vault_matches ovm where ovm.match_id = m.id)
      and exists (
        select 1
        from public.user_match_vault other_v
        where other_v.match_id = m.id
          and other_v.user_id <> p_user_id
      )
  ),
  preserved_tourn_candidates as (
    select t.*
    from public.tournaments t
    join public.tournament_seats ts
      on ts.tournament_id = t.id
     and ts.user_id = p_user_id
     and ts.participant_kind in ('registered_host', 'registered_claimed')
    where p_user_id is not null
      and t.status = 'completed'
      and not exists (select 1 from own_vault_tournaments ovt where ovt.tournament_id = t.id)
      and not exists (
        select 1
        from recent_3 r
        where r.tournament_id = t.id
      )
      and exists (
        select 1
        from public.user_match_vault other_v
        where other_v.tournament_id = t.id
          and other_v.user_id <> p_user_id
      )
  ),
  preserved_tourn_seat_totals as (
    select
      ptc.id as tournament_id,
      mp.seat_index,
      sum(mp.final_score)::numeric(12,2) as cumulative_score,
      sum(mp.skill_score)::numeric(6,2) as total_skill_score,
      max(mp.display_name) as seat_display_name
    from preserved_tourn_candidates ptc
    join public.matches m on m.tournament_id = ptc.id
    join public.match_participants mp on mp.match_id = m.id
    group by ptc.id, mp.seat_index
  ),
  preserved_tourn_ranked as (
    select
      ptst.tournament_id,
      ptst.seat_index,
      ptst.cumulative_score,
      ptst.total_skill_score,
      ptst.seat_display_name,
      rank() over (
        partition by ptst.tournament_id
        order by ptst.cumulative_score desc
      )::integer as tourn_rank
    from preserved_tourn_seat_totals ptst
  ),
  preserved_tourn_rows as (
    select
      'preserved_tournament'::text as section,
      t.id as target_id,
      'tournament'::text as mode,
      t.id as tournament_id,
      null::smallint as tournament_match_index,
      t.created_at,
      t.completed_at,
      t.participant_count,
      coalesce(array_length(t.role_ids, 1), 0)::integer as role_count,
      champ_tr.seat_display_name as winner_name,
      ts.display_name as user_display_name,
      ts.crest_id as user_crest_id,
      ts.participant_kind as user_participant_kind,
      my_tr.cumulative_score as user_score,
      my_tr.total_skill_score as user_skill_score,
      my_tr.tourn_rank as user_rank,
      (t.champion_seat_index is not null and t.champion_seat_index = ts.seat_index) as user_won,
      (t.host_user_id = p_user_id or ts.participant_kind = 'registered_host') as is_host,
      true as preserved_by_participant
    from preserved_tourn_candidates t
    join public.tournament_seats ts
      on ts.tournament_id = t.id
     and ts.user_id = p_user_id
    left join preserved_tourn_ranked my_tr
      on my_tr.tournament_id = t.id
     and my_tr.seat_index = ts.seat_index
    left join preserved_tourn_ranked champ_tr
      on champ_tr.tournament_id = t.id
     and champ_tr.seat_index = t.champion_seat_index
  )
  select * from recent_rows
  union all
  select * from preserved_quick_rows
  union all
  select * from preserved_tourn_rows
  order by section asc, created_at desc, target_id desc;
$$;

revoke all on function public.get_user_retention_overview(uuid) from public, anon, authenticated;
grant execute on function public.get_user_retention_overview(uuid) to service_role;
