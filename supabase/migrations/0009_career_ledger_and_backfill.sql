-- Phase 1B.8.2: Lifetime Career Ledger, Historical Backfill & Leaderboard Cutover
-- Target: willow-pavilion-dev (kqgcbsmjrmsciamikofq) ONLY
-- Note: career_stat_events intentionally has NO foreign key to matches or tournaments
--       so lifetime statistics survive future detailed match/tournament cleanup.

-- ============================================================================
-- 1. TABLES & RLS
-- ============================================================================

create table if not exists public.user_career_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  completed_matches integer not null default 0,
  completed_tournaments integer not null default 0,
  match_wins integer not null default 0,
  tournament_wins integer not null default 0,
  cumulative_match_points numeric(12,2) not null default 0.00,
  highest_match_score numeric(6,2),
  highest_match_at timestamptz,
  updated_at timestamptz not null default pg_catalog.now(),
  constraint user_career_stats_completed_matches_nonneg check (completed_matches >= 0),
  constraint user_career_stats_completed_tournaments_nonneg check (completed_tournaments >= 0),
  constraint user_career_stats_match_wins_nonneg check (match_wins >= 0),
  constraint user_career_stats_tournament_wins_nonneg check (tournament_wins >= 0),
  constraint user_career_stats_cumulative_points_nonneg check (cumulative_match_points >= 0),
  constraint user_career_stats_highest_score_nonneg check (
    highest_match_score is null or highest_match_score >= 0
  )
);

create index if not exists user_career_stats_active_idx
  on public.user_career_stats (user_id)
  where completed_matches > 0;

alter table public.user_career_stats enable row level security;
revoke all on public.user_career_stats from public, anon, authenticated;
grant select on public.user_career_stats to authenticated;

drop policy if exists "user_career_stats_select_own" on public.user_career_stats;
create policy "user_career_stats_select_own"
  on public.user_career_stats
  for select
  to authenticated
  using (auth.uid() = user_id);

create table if not exists public.career_stat_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_kind text not null,
  source_id uuid not null,
  final_score numeric(6,2),
  is_winner boolean not null default false,
  occurred_at timestamptz not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint career_stat_events_kind_valid check (
    event_kind in ('match_participant', 'tournament_completion')
  ),
  constraint career_stat_events_final_score_nonneg check (
    final_score is null or final_score >= 0
  ),
  constraint career_stat_events_unique_source unique (user_id, event_kind, source_id)
);

create index if not exists career_stat_events_user_kind_idx
  on public.career_stat_events (user_id, event_kind, occurred_at desc);

alter table public.career_stat_events enable row level security;
revoke all on public.career_stat_events from public, anon, authenticated;

-- Track authoritative tournament activity timestamp for future retention checks
alter table public.tournaments
  add column if not exists last_activity_at timestamptz not null default pg_catalog.now();

with latest_activity as (
  select
    t.id as tournament_id,
    greatest(
      t.created_at,
      coalesce(max(m.created_at), t.created_at),
      coalesce(t.completed_at, t.created_at)
    ) as activity_at
  from public.tournaments t
  left join public.matches m on m.tournament_id = t.id
  group by t.id, t.created_at, t.completed_at
)
update public.tournaments as t
set last_activity_at = la.activity_at
from latest_activity la
where t.id = la.tournament_id;

create index if not exists tournaments_in_progress_activity_idx
  on public.tournaments (last_activity_at)
  where status = 'in_progress';

-- ============================================================================
-- 2. IDEMPOTENT CAREER EVENT HELPER (INTERNAL / service_role ONLY)
-- ============================================================================

create or replace function public._record_career_stat_event(
  p_user_id uuid,
  p_event_kind text,
  p_source_id uuid,
  p_final_score numeric(6,2),
  p_is_winner boolean,
  p_occurred_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted_id uuid;
begin
  if p_user_id is null or p_source_id is null or p_event_kind is null then
    return false;
  end if;

  if p_event_kind not in ('match_participant', 'tournament_completion') then
    raise exception 'Invalid career event kind: %', p_event_kind;
  end if;

  insert into public.career_stat_events (
    user_id,
    event_kind,
    source_id,
    final_score,
    is_winner,
    occurred_at
  )
  values (
    p_user_id,
    p_event_kind,
    p_source_id,
    case when p_event_kind = 'match_participant' then p_final_score else null end,
    coalesce(p_is_winner, false),
    coalesce(p_occurred_at, pg_catalog.now())
  )
  on conflict (user_id, event_kind, source_id) do nothing
  returning id into v_inserted_id;

  if v_inserted_id is null then
    return false;
  end if;

  insert into public.user_career_stats (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;

  if p_event_kind = 'match_participant' then
    update public.user_career_stats as ucs
    set completed_matches = ucs.completed_matches + 1,
        match_wins = ucs.match_wins + case when coalesce(p_is_winner, false) then 1 else 0 end,
        cumulative_match_points = (
          ucs.cumulative_match_points + coalesce(p_final_score, 0)
        )::numeric(12,2),
        highest_match_at = case
          when ucs.highest_match_score is null or p_final_score > ucs.highest_match_score then
            coalesce(p_occurred_at, pg_catalog.now())
          when p_final_score = ucs.highest_match_score
               and (ucs.highest_match_at is null or coalesce(p_occurred_at, pg_catalog.now()) > ucs.highest_match_at) then
            coalesce(p_occurred_at, pg_catalog.now())
          else ucs.highest_match_at
        end,
        highest_match_score = case
          when ucs.highest_match_score is null or p_final_score > ucs.highest_match_score then
            p_final_score
          else ucs.highest_match_score
        end,
        updated_at = pg_catalog.now()
    where ucs.user_id = p_user_id;
  else
    update public.user_career_stats as ucs
    set completed_tournaments = ucs.completed_tournaments + 1,
        tournament_wins = ucs.tournament_wins + case when coalesce(p_is_winner, false) then 1 else 0 end,
        updated_at = pg_catalog.now()
    where ucs.user_id = p_user_id;
  end if;

  return true;
end;
$$;

revoke all on function public._record_career_stat_event(uuid, text, uuid, numeric, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public._record_career_stat_event(uuid, text, uuid, numeric, boolean, timestamptz) to service_role;

-- ============================================================================
-- 3. HISTORICAL BACKFILL & DETERMINISTIC AGGREGATE RECONSTRUCTION
-- ============================================================================

insert into public.career_stat_events (
  user_id,
  event_kind,
  source_id,
  final_score,
  is_winner,
  occurred_at
)
select
  mp.user_id,
  'match_participant'::text,
  m.id,
  mp.final_score,
  mp.is_winner,
  m.created_at
from public.match_participants mp
join public.matches m on m.id = mp.match_id
join auth.users au on au.id = mp.user_id
where mp.user_id is not null
  and mp.participant_kind in ('registered_host', 'registered_claimed')
on conflict (user_id, event_kind, source_id) do nothing;

insert into public.career_stat_events (
  user_id,
  event_kind,
  source_id,
  final_score,
  is_winner,
  occurred_at
)
select
  ts.user_id,
  'tournament_completion'::text,
  t.id,
  null::numeric(6,2),
  (t.champion_seat_index is not null and ts.seat_index = t.champion_seat_index),
  coalesce(t.completed_at, t.created_at)
from public.tournament_seats ts
join public.tournaments t on t.id = ts.tournament_id
join auth.users au on au.id = ts.user_id
where t.status = 'completed'
  and ts.user_id is not null
  and ts.participant_kind in ('registered_host', 'registered_claimed')
on conflict (user_id, event_kind, source_id) do nothing;

-- Reconstruct user_career_stats deterministically from career_stat_events
with reconstructed as (
  select
    e.user_id,
    count(*) filter (where e.event_kind = 'match_participant')::integer as completed_matches,
    count(*) filter (where e.event_kind = 'tournament_completion')::integer as completed_tournaments,
    count(*) filter (where e.event_kind = 'match_participant' and e.is_winner)::integer as match_wins,
    count(*) filter (where e.event_kind = 'tournament_completion' and e.is_winner)::integer as tournament_wins,
    coalesce(sum(e.final_score) filter (where e.event_kind = 'match_participant'), 0)::numeric(12,2) as cumulative_match_points,
    (max(e.final_score) filter (where e.event_kind = 'match_participant'))::numeric(6,2) as highest_match_score,
    (array_agg(e.occurred_at order by e.final_score desc, e.occurred_at desc)
      filter (where e.event_kind = 'match_participant'))[1] as highest_match_at
  from public.career_stat_events e
  group by e.user_id
)
insert into public.user_career_stats (
  user_id,
  completed_matches,
  completed_tournaments,
  match_wins,
  tournament_wins,
  cumulative_match_points,
  highest_match_score,
  highest_match_at,
  updated_at
)
select
  r.user_id,
  r.completed_matches,
  r.completed_tournaments,
  r.match_wins,
  r.tournament_wins,
  r.cumulative_match_points,
  r.highest_match_score,
  r.highest_match_at,
  pg_catalog.now()
from reconstructed r
on conflict (user_id) do update
set completed_matches = excluded.completed_matches,
    completed_tournaments = excluded.completed_tournaments,
    match_wins = excluded.match_wins,
    tournament_wins = excluded.tournament_wins,
    cumulative_match_points = excluded.cumulative_match_points,
    highest_match_score = excluded.highest_match_score,
    highest_match_at = excluded.highest_match_at,
    updated_at = pg_catalog.now();

-- ============================================================================
-- 4. UPDATE record_completed_match TO RECORD CAREER EVENTS ATOMICALLY
-- ============================================================================

create or replace function public.record_completed_match(
  p_host_user_id uuid,
  p_client_submission_id uuid,
  p_mode text,
  p_scoring_version text,
  p_role_ids text[],
  p_rules_snapshot jsonb,
  p_host_seat_index smallint,
  p_winner_seat_index smallint,
  p_participants jsonb,
  p_tournament_submission_id uuid default null,
  p_tournament_match_index smallint default null
)
returns table (
  match_id uuid,
  tournament_id uuid,
  already_saved boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_match_id uuid;
  v_existing_tournament_id uuid;
  v_tournament public.tournaments%rowtype;
  v_participant_count smallint;
  v_role_count integer;
  v_distinct_role_count integer;
  v_tournament_id uuid;
  v_match_id uuid;
  v_match_created_at timestamptz;
  v_completed_at timestamptz;
  v_participant jsonb;
  v_pick jsonb;
  v_seat_idx smallint;
  v_seat_user_id uuid;
  v_seat_kind text;
  v_seat_claimed_at timestamptz;
  v_seat_display_name text;
  v_seat_crest_id text;
  v_match_participant_id uuid;
  v_seen_seats smallint[] := '{}';
  v_winner_count integer := 0;
  v_is_winner boolean;
  v_submitted_display_name text;
  v_submitted_crest_id text;
  v_seen_match_players integer[] := '{}';
  v_seen_pick_roles text[];
  v_seen_pick_orders smallint[];
  v_pick_role_id text;
  v_pick_order smallint;
  v_pick_player_id integer;
  v_player_snapshot jsonb;
  v_suitability smallint;
  v_contribution smallint;
  v_skill_score numeric(6,2);
  v_final_score numeric(6,2);
  v_rank smallint;
  v_existing_match_count integer;
  v_max_match_index smallint;
  v_tournament_seat_count integer;
  v_host_seat_count integer;
  v_host_at_index_count integer;
  v_completed_matches_count integer;
  v_champion_seat smallint;
  v_expected_idx smallint;
  v_t_seat record;
begin
  -- Validate scalar inputs
  if p_host_user_id is null then
    raise exception 'Host user ID is required';
  end if;
  if p_client_submission_id is null then
    raise exception 'Client submission ID is required';
  end if;
  if p_mode not in ('quick', 'tournament') then
    raise exception 'Invalid mode: %', p_mode;
  end if;
  if nullif(trim(coalesce(p_scoring_version, '')), '') is null then
    raise exception 'Scoring version is required';
  end if;
  if p_rules_snapshot is null or jsonb_typeof(p_rules_snapshot) <> 'object' then
    raise exception 'p_rules_snapshot must be a JSON object';
  end if;

  v_role_count := coalesce(array_length(p_role_ids, 1), 0);
  if v_role_count not between 3 and 11 then
    raise exception 'Invalid role_ids length: %', v_role_count;
  end if;
  select count(distinct r)
    into v_distinct_role_count
  from unnest(p_role_ids) as r
  where nullif(trim(coalesce(r, '')), '') is not null;

  if v_distinct_role_count <> v_role_count then
    raise exception 'role_ids must contain distinct non-empty role IDs';
  end if;

  if p_participants is null or jsonb_typeof(p_participants) <> 'array' then
    raise exception 'p_participants must be a JSON array';
  end if;

  v_participant_count := jsonb_array_length(p_participants);
  if v_participant_count not between 2 and 8 then
    raise exception 'Participant count must be between 2 and 8';
  end if;
  if p_host_seat_index is null or p_host_seat_index < 0 or p_host_seat_index >= v_participant_count then
    raise exception 'Invalid host seat index: %', p_host_seat_index;
  end if;
  if p_winner_seat_index is null or p_winner_seat_index < 0 or p_winner_seat_index >= v_participant_count then
    raise exception 'Invalid winner seat index: %', p_winner_seat_index;
  end if;

  if p_mode = 'quick' then
    if p_tournament_submission_id is not null or p_tournament_match_index is not null then
      raise exception 'Quick match cannot specify tournament parameters';
    end if;
  else
    if p_tournament_submission_id is null or p_tournament_match_index is null or p_tournament_match_index not between 1 and 3 then
      raise exception 'Tournament match requires tournament_submission_id and match_index 1..3';
    end if;
  end if;

  -- Pre-validate complete participant roster and all picks before any writes
  for v_participant in select * from jsonb_array_elements(p_participants)
  loop
    if jsonb_typeof(v_participant) <> 'object' then
      raise exception 'Each participant entry must be a JSON object';
    end if;

    if (v_participant ->> 'seat_index') is null then
      raise exception 'Participant seat_index is required';
    end if;
    v_seat_idx := (v_participant ->> 'seat_index')::smallint;
    if v_seat_idx < 0 or v_seat_idx >= v_participant_count then
      raise exception 'Participant seat_index % out of range 0..%', v_seat_idx, v_participant_count - 1;
    end if;
    if v_seat_idx = any(v_seen_seats) then
      raise exception 'Duplicate participant seat_index %', v_seat_idx;
    end if;
    v_seen_seats := array_append(v_seen_seats, v_seat_idx);

    if char_length(trim(coalesce(v_participant ->> 'display_name', ''))) not between 1 and 50 then
      raise exception 'Participant display_name at seat % must be 1..50 characters', v_seat_idx;
    end if;

    v_skill_score := (v_participant ->> 'skill_score')::numeric(6,2);
    v_final_score := (v_participant ->> 'final_score')::numeric(6,2);
    v_rank := (v_participant ->> 'rank')::smallint;
    if v_skill_score is null or v_skill_score < 0 or v_final_score is null or v_final_score < 0 then
      raise exception 'Participant scores at seat % must be non-negative', v_seat_idx;
    end if;
    if v_rank is null or v_rank not between 1 and v_participant_count then
      raise exception 'Participant rank at seat % must be 1..%', v_seat_idx, v_participant_count;
    end if;

    v_is_winner := coalesce((v_participant ->> 'is_winner')::boolean, false);
    if v_is_winner then
      v_winner_count := v_winner_count + 1;
      if v_seat_idx <> p_winner_seat_index then
        raise exception 'Participant at seat % marked is_winner=true but p_winner_seat_index is %', v_seat_idx, p_winner_seat_index;
      end if;
    elsif v_seat_idx = p_winner_seat_index then
      raise exception 'Participant at winner seat % must have is_winner=true', p_winner_seat_index;
    end if;

    if (v_participant -> 'picks') is null or jsonb_typeof(v_participant -> 'picks') <> 'array' then
      raise exception 'Participant picks at seat % must be a JSON array', v_seat_idx;
    end if;
    if jsonb_array_length(v_participant -> 'picks') <> v_role_count then
      raise exception 'Participant at seat % must have exactly % picks', v_seat_idx, v_role_count;
    end if;

    v_seen_pick_roles := '{}';
    v_seen_pick_orders := '{}';

    for v_pick in select * from jsonb_array_elements(v_participant -> 'picks')
    loop
      if jsonb_typeof(v_pick) <> 'object' then
        raise exception 'Each pick entry must be a JSON object';
      end if;

      v_pick_role_id := v_pick ->> 'role_id';
      if nullif(trim(coalesce(v_pick_role_id, '')), '') is null or not (v_pick_role_id = any(p_role_ids)) then
        raise exception 'Invalid pick role_id "%" at seat %', v_pick_role_id, v_seat_idx;
      end if;
      if v_pick_role_id = any(v_seen_pick_roles) then
        raise exception 'Duplicate pick role_id "%" at seat %', v_pick_role_id, v_seat_idx;
      end if;
      v_seen_pick_roles := array_append(v_seen_pick_roles, v_pick_role_id);

      if nullif(trim(coalesce(v_pick ->> 'role_label', '')), '') is null then
        raise exception 'Missing role_label for role "%" at seat %', v_pick_role_id, v_seat_idx;
      end if;

      v_pick_order := (v_pick ->> 'pick_order')::smallint;
      if v_pick_order is null or v_pick_order not between 1 and v_role_count then
        raise exception 'Invalid pick_order % at seat %', v_pick_order, v_seat_idx;
      end if;
      if v_pick_order = any(v_seen_pick_orders) then
        raise exception 'Duplicate pick_order % at seat %', v_pick_order, v_seat_idx;
      end if;
      v_seen_pick_orders := array_append(v_seen_pick_orders, v_pick_order);

      v_pick_player_id := (v_pick ->> 'player_id')::integer;
      if v_pick_player_id is null then
        raise exception 'Missing player_id for role "%" at seat %', v_pick_role_id, v_seat_idx;
      end if;
      if v_pick_player_id = any(v_seen_match_players) then
        raise exception 'Duplicate player_id % across match', v_pick_player_id;
      end if;
      v_seen_match_players := array_append(v_seen_match_players, v_pick_player_id);

      v_player_snapshot := v_pick -> 'player_snapshot';
      if v_player_snapshot is null or jsonb_typeof(v_player_snapshot) <> 'object' then
        raise exception 'Missing player_snapshot object for player %', v_pick_player_id;
      end if;
      if nullif(trim(coalesce(v_player_snapshot ->> 'name', '')), '') is null
         or nullif(trim(coalesce(v_player_snapshot ->> 'country', '')), '') is null
         or (v_player_snapshot ->> 'overall') is null
         or (v_player_snapshot ->> 'bat') is null
         or (v_player_snapshot ->> 'power') is null
         or (v_player_snapshot ->> 'anchor') is null
         or (v_player_snapshot ->> 'keep') is null
         or (v_player_snapshot ->> 'seam') is null
         or (v_player_snapshot ->> 'spin') is null
         or (v_player_snapshot ->> 'death') is null
         or (v_player_snapshot ->> 'captaincy') is null
         or (v_player_snapshot ->> 'fielding') is null then
        raise exception 'Incomplete player_snapshot fields for player %', v_pick_player_id;
      end if;

      v_suitability := (v_pick ->> 'suitability')::smallint;
      v_contribution := (v_pick ->> 'contribution')::smallint;
      if v_suitability is null or v_suitability not between 0 and 100 then
        raise exception 'Invalid suitability % for player %', v_suitability, v_pick_player_id;
      end if;
      if v_contribution is null or v_contribution < 0 then
        raise exception 'Invalid contribution % for player %', v_contribution, v_pick_player_id;
      end if;
    end loop;
  end loop;

  -- Verify every seat 0..v_participant_count - 1 is present
  for v_expected_idx in 0..(v_participant_count - 1)
  loop
    if not (v_expected_idx = any(v_seen_seats)) then
      raise exception 'Missing seat_index % in participants roster', v_expected_idx;
    end if;
  end loop;

  if v_winner_count <> 1 then
    raise exception 'Exactly one participant must have is_winner=true (found %)', v_winner_count;
  end if;

  -- Serialize concurrent retries from the same host
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_host_user_id::text || ':' || p_client_submission_id::text)
  );

  -- Idempotency check by (host_user_id, client_submission_id)
  select m.id, m.tournament_id
    into v_existing_match_id, v_existing_tournament_id
  from public.matches m
  where m.host_user_id = p_host_user_id
    and m.client_submission_id = p_client_submission_id;

  if v_existing_match_id is not null then
    return query select v_existing_match_id, v_existing_tournament_id, true;
    return;
  end if;

  -- Resolve or create tournament if mode = 'tournament'
  if p_mode = 'tournament' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_host_user_id::text || ':t:' || p_tournament_submission_id::text)
    );

    select *
      into v_tournament
    from public.tournaments t
    where t.host_user_id = p_host_user_id
      and t.client_submission_id = p_tournament_submission_id
    for update;

    if not found then
      if p_tournament_match_index <> 1 then
        raise exception 'Tournament Match 1 must be saved before Match %', p_tournament_match_index;
      end if;

      insert into public.tournaments (
        host_user_id,
        client_submission_id,
        scoring_version,
        role_ids,
        participant_count,
        status,
        last_activity_at
      )
      values (
        p_host_user_id,
        p_tournament_submission_id,
        p_scoring_version,
        p_role_ids,
        v_participant_count,
        'in_progress',
        pg_catalog.now()
      )
      returning id into v_tournament_id;

      -- Initialize authoritative tournament seats
      for v_participant in select * from jsonb_array_elements(p_participants)
      loop
        v_seat_idx := (v_participant ->> 'seat_index')::smallint;
        if v_seat_idx = p_host_seat_index then
          v_seat_user_id := p_host_user_id;
          v_seat_kind := 'registered_host';
          v_seat_claimed_at := pg_catalog.now();
        else
          v_seat_user_id := null;
          v_seat_kind := 'local_guest';
          v_seat_claimed_at := null;
        end if;

        insert into public.tournament_seats (
          tournament_id,
          seat_index,
          display_name,
          crest_id,
          user_id,
          participant_kind,
          claimed_at
        )
        values (
          v_tournament_id,
          v_seat_idx,
          trim(v_participant ->> 'display_name'),
          coalesce(nullif(trim(v_participant ->> 'crest_id'), ''), 'lion'),
          v_seat_user_id,
          v_seat_kind,
          v_seat_claimed_at
        );
      end loop;
    else
      v_tournament_id := v_tournament.id;

      if v_tournament.host_user_id is distinct from p_host_user_id then
        raise exception 'Tournament does not belong to host';
      end if;
      if v_tournament.status <> 'in_progress' then
        raise exception 'Tournament % is already completed', v_tournament_id;
      end if;
      if v_tournament.participant_count <> v_participant_count then
        raise exception 'Tournament participant count mismatch (expected %, got %)', v_tournament.participant_count, v_participant_count;
      end if;
      if v_tournament.role_ids <> p_role_ids then
        raise exception 'Tournament role configuration mismatch';
      end if;
      if v_tournament.scoring_version <> p_scoring_version then
        raise exception 'Tournament scoring version mismatch';
      end if;

      -- Enforce strict sequential match saving (1 -> 2 -> 3)
      select count(*), coalesce(max(m.tournament_match_index), 0)
        into v_existing_match_count, v_max_match_index
      from public.matches m
      where m.tournament_id = v_tournament_id;

      if p_tournament_match_index <> v_existing_match_count + 1
         or v_max_match_index <> v_existing_match_count then
        raise exception 'Invalid tournament match sequence: expected index %, got %', v_existing_match_count + 1, p_tournament_match_index;
      end if;

      -- Verify tournament seat roster and host seat identity
      select count(*),
             count(*) filter (where ts.user_id = p_host_user_id and ts.participant_kind = 'registered_host'),
             count(*) filter (where ts.seat_index = p_host_seat_index and ts.user_id = p_host_user_id and ts.participant_kind = 'registered_host')
        into v_tournament_seat_count, v_host_seat_count, v_host_at_index_count
      from public.tournament_seats ts
      where ts.tournament_id = v_tournament_id;

      if v_tournament_seat_count <> v_participant_count then
        raise exception 'Tournament seat roster mismatch';
      end if;
      if v_host_seat_count <> 1 or v_host_at_index_count <> 1 then
        raise exception 'Tournament host seat identity mismatch at seat %', p_host_seat_index;
      end if;

      update public.tournaments as t
      set last_activity_at = pg_catalog.now()
      where t.id = v_tournament_id;
    end if;
  end if;

  -- Insert match
  insert into public.matches (
    host_user_id,
    client_submission_id,
    tournament_id,
    tournament_match_index,
    mode,
    scoring_version,
    role_ids,
    rules_snapshot,
    participant_count,
    winner_seat_index
  )
  values (
    p_host_user_id,
    p_client_submission_id,
    v_tournament_id,
    p_tournament_match_index,
    p_mode,
    p_scoring_version,
    p_role_ids,
    p_rules_snapshot,
    v_participant_count,
    p_winner_seat_index
  )
  returning id, created_at into v_match_id, v_match_created_at;

  -- Insert participants, picks, and career events for every eligible registered participant
  for v_participant in select * from jsonb_array_elements(p_participants)
  loop
    v_seat_idx := (v_participant ->> 'seat_index')::smallint;
    v_submitted_display_name := trim(v_participant ->> 'display_name');
    v_submitted_crest_id := coalesce(nullif(trim(v_participant ->> 'crest_id'), ''), 'lion');
    v_final_score := (v_participant ->> 'final_score')::numeric(6,2);
    v_is_winner := coalesce((v_participant ->> 'is_winner')::boolean, false);

    if p_mode = 'tournament' then
      select ts.display_name, ts.crest_id, ts.user_id, ts.participant_kind, ts.claimed_at
        into v_seat_display_name, v_seat_crest_id, v_seat_user_id, v_seat_kind, v_seat_claimed_at
      from public.tournament_seats ts
      where ts.tournament_id = v_tournament_id
        and ts.seat_index = v_seat_idx;

      if not found then
        raise exception 'Missing tournament seat % for tournament %', v_seat_idx, v_tournament_id;
      end if;

      if v_seat_display_name is distinct from v_submitted_display_name then
        raise exception 'Tournament seat % display_name mismatch (expected "%", got "%")', v_seat_idx, v_seat_display_name, v_submitted_display_name;
      end if;
      if v_seat_crest_id is distinct from v_submitted_crest_id then
        raise exception 'Tournament seat % crest_id mismatch (expected "%", got "%")', v_seat_idx, v_seat_crest_id, v_submitted_crest_id;
      end if;

      if v_seat_idx = p_host_seat_index and (v_seat_user_id is distinct from p_host_user_id or v_seat_kind <> 'registered_host') then
        raise exception 'Host seat % identity invariant failed', v_seat_idx;
      end if;
      if v_seat_idx <> p_host_seat_index and v_seat_kind = 'registered_host' then
        raise exception 'Non-host seat % cannot have registered_host kind', v_seat_idx;
      end if;
    else
      if v_seat_idx = p_host_seat_index then
        v_seat_user_id := p_host_user_id;
        v_seat_kind := 'registered_host';
        v_seat_claimed_at := pg_catalog.now();
      else
        v_seat_user_id := null;
        v_seat_kind := 'local_guest';
        v_seat_claimed_at := null;
      end if;
    end if;

    insert into public.match_participants (
      match_id,
      seat_index,
      user_id,
      participant_kind,
      display_name,
      crest_id,
      skill_score,
      final_score,
      rank,
      is_winner,
      claimed_at
    )
    values (
      v_match_id,
      v_seat_idx,
      v_seat_user_id,
      v_seat_kind,
      v_submitted_display_name,
      v_submitted_crest_id,
      (v_participant ->> 'skill_score')::numeric(6,2),
      v_final_score,
      (v_participant ->> 'rank')::smallint,
      v_is_winner,
      v_seat_claimed_at
    )
    returning id into v_match_participant_id;

    if v_seat_user_id is not null and v_seat_kind in ('registered_host', 'registered_claimed') then
      perform public._record_career_stat_event(
        v_seat_user_id,
        'match_participant',
        v_match_id,
        v_final_score,
        v_is_winner,
        v_match_created_at
      );
    end if;

    for v_pick in select * from jsonb_array_elements(v_participant -> 'picks')
    loop
      insert into public.match_picks (
        match_id,
        match_participant_id,
        pick_order,
        role_id,
        role_label,
        player_id,
        player_snapshot,
        suitability,
        contribution
      )
      values (
        v_match_id,
        v_match_participant_id,
        (v_pick ->> 'pick_order')::smallint,
        v_pick ->> 'role_id',
        trim(v_pick ->> 'role_label'),
        (v_pick ->> 'player_id')::integer,
        v_pick -> 'player_snapshot',
        (v_pick ->> 'suitability')::smallint,
        (v_pick ->> 'contribution')::smallint
      );
    end loop;
  end loop;

  -- Finalize tournament only if all 3 valid matches (1, 2, 3) exist
  if p_mode = 'tournament' then
    select count(*)
      into v_completed_matches_count
    from public.matches m
    where m.tournament_id = v_tournament_id
      and m.tournament_match_index in (1, 2, 3);

    if v_completed_matches_count = 3 then
      select mp.seat_index
        into v_champion_seat
      from public.match_participants mp
      join public.matches m on m.id = mp.match_id
      where m.tournament_id = v_tournament_id
      group by mp.seat_index
      order by sum(mp.final_score) desc, mp.seat_index asc
      limit 1;

      v_completed_at := pg_catalog.now();

      update public.tournaments as t
      set status = 'completed',
          champion_seat_index = v_champion_seat,
          completed_at = v_completed_at,
          last_activity_at = v_completed_at
      where t.id = v_tournament_id;

      for v_t_seat in
        select ts.user_id, ts.seat_index
        from public.tournament_seats ts
        where ts.tournament_id = v_tournament_id
          and ts.user_id is not null
          and ts.participant_kind in ('registered_host', 'registered_claimed')
      loop
        perform public._record_career_stat_event(
          v_t_seat.user_id,
          'tournament_completion',
          v_tournament_id,
          null::numeric(6,2),
          (v_champion_seat is not null and v_t_seat.seat_index = v_champion_seat),
          v_completed_at
        );
      end loop;
    end if;
  end if;

  return query select v_match_id, v_tournament_id, false;
end;
$$;

revoke all on function public.record_completed_match(
  uuid, uuid, text, text, text[], jsonb, smallint, smallint, jsonb, uuid, smallint
) from public, anon, authenticated;
grant execute on function public.record_completed_match(
  uuid, uuid, text, text, text[], jsonb, smallint, smallint, jsonb, uuid, smallint
) to service_role;

-- ============================================================================
-- 5. UPDATE accept_claim_invitation TO CREDIT CLAIMED CAREER EVENTS ATOMICALLY
-- ============================================================================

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
  v_tournament_row public.tournaments%rowtype;
  v_claimed_score numeric(6,2);
  v_claimed_winner boolean;
  v_claimed_match_at timestamptz;
  v_t_match record;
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
    update public.match_claim_invitations as inv
    set status = 'expired',
        updated_at = pg_catalog.now()
    where inv.id = v_inv.id;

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

    update public.match_participants as mp
    set user_id = p_recipient_user_id,
        participant_kind = 'registered_claimed',
        claimed_at = pg_catalog.now()
    where mp.match_id = v_inv.match_id
      and mp.seat_index = v_inv.seat_index
      and mp.participant_kind = 'local_guest'
      and mp.user_id is null
    returning mp.final_score, mp.is_winner
      into v_claimed_score, v_claimed_winner;

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> 1 then
      return query select false, v_inv.status, 'SEAT_ALREADY_CLAIMED'::text;
      return;
    end if;

    select m.created_at
      into v_claimed_match_at
    from public.matches m
    where m.id = v_inv.match_id;

    perform public._record_career_stat_event(
      p_recipient_user_id,
      'match_participant',
      v_inv.match_id,
      v_claimed_score,
      v_claimed_winner,
      v_claimed_match_at
    );

    update public.match_claim_invitations as inv
    set status = 'revoked',
        responded_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    where inv.scope = 'match'
      and inv.match_id = v_inv.match_id
      and inv.seat_index = v_inv.seat_index
      and inv.status = 'pending'
      and inv.id <> v_inv.id;
  else
    -- Lock tournament and all its seats
    select * into v_tournament_row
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

    update public.tournament_seats as ts
    set user_id = p_recipient_user_id,
        participant_kind = 'registered_claimed',
        claimed_at = pg_catalog.now()
    where ts.id = v_seat_row.id
      and ts.participant_kind = 'local_guest'
      and ts.user_id is null;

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

    update public.tournaments as t
    set last_activity_at = pg_catalog.now()
    where t.id = v_inv.tournament_id;

    for v_t_match in
      select m.id as match_id, m.created_at, mp.final_score, mp.is_winner
      from public.matches m
      join public.match_participants mp on mp.match_id = m.id
      where m.tournament_id = v_inv.tournament_id
        and mp.seat_index = v_inv.seat_index
        and mp.user_id = p_recipient_user_id
    loop
      perform public._record_career_stat_event(
        p_recipient_user_id,
        'match_participant',
        v_t_match.match_id,
        v_t_match.final_score,
        v_t_match.is_winner,
        v_t_match.created_at
      );
    end loop;

    if v_tournament_row.status = 'completed' then
      perform public._record_career_stat_event(
        p_recipient_user_id,
        'tournament_completion',
        v_inv.tournament_id,
        null::numeric(6,2),
        (v_tournament_row.champion_seat_index is not null and v_inv.seat_index = v_tournament_row.champion_seat_index),
        coalesce(v_tournament_row.completed_at, v_tournament_row.created_at)
      );
    end if;

    update public.match_claim_invitations as inv
    set status = 'revoked',
        responded_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    where inv.scope = 'tournament'
      and inv.tournament_id = v_inv.tournament_id
      and inv.seat_index = v_inv.seat_index
      and inv.status = 'pending'
      and inv.id <> v_inv.id;
  end if;

  update public.match_claim_invitations as inv
  set status = 'accepted',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where inv.id = v_inv.id;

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

-- ============================================================================
-- 6. CUT OVER get_friends_leaderboards_for_user TO user_career_stats
-- ============================================================================

create or replace function public.get_friends_leaderboards_for_user(
  p_user_id uuid,
  p_limit integer default 100
)
returns table (
  category text,
  rank integer,
  username text,
  display_name text,
  avatar_url text,
  is_current_user boolean,
  score numeric(12,2),
  matches_played integer,
  best_match_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer_valid as (
    select p.id
    from public.profiles p
    where p_user_id is not null
      and p.id = p_user_id
  ),
  eligible_users as (
    select vv.id as user_id
    from viewer_valid vv
    union
    select
      case
        when f.user_low_id = vv.id then f.user_high_id
        else f.user_low_id
      end as user_id
    from viewer_valid vv
    join public.friendships f
      on (f.user_low_id = vv.id or f.user_high_id = vv.id)
     and f.status = 'accepted'
  ),
  aggregated as (
    select
      eu.user_id,
      ucs.highest_match_score::numeric(12,2) as highest_score,
      ucs.cumulative_match_points::numeric(12,2) as cumulative_score,
      ucs.completed_matches as matches_played,
      ucs.highest_match_at as best_match_at
    from eligible_users eu
    join public.user_career_stats ucs on ucs.user_id = eu.user_id
    where ucs.completed_matches > 0
      and ucs.highest_match_score is not null
  ),
  ranked_highest as (
    select
      'highest'::text as category,
      rank() over (order by a.highest_score desc)::integer as rank,
      p.username,
      p.display_name,
      p.avatar_url,
      (a.user_id = p_user_id) as is_current_user,
      a.highest_score as score,
      a.matches_played,
      a.best_match_at
    from aggregated a
    join public.profiles p on p.id = a.user_id
    order by rank asc, p.display_name asc, p.username asc
    limit greatest(1, least(coalesce(p_limit, 100), 200))
  ),
  ranked_cumulative as (
    select
      'cumulative'::text as category,
      rank() over (order by a.cumulative_score desc)::integer as rank,
      p.username,
      p.display_name,
      p.avatar_url,
      (a.user_id = p_user_id) as is_current_user,
      a.cumulative_score as score,
      a.matches_played,
      null::timestamptz as best_match_at
    from aggregated a
    join public.profiles p on p.id = a.user_id
    order by rank asc, p.display_name asc, p.username asc
    limit greatest(1, least(coalesce(p_limit, 100), 200))
  )
  select * from ranked_highest
  union all
  select * from ranked_cumulative;
$$;

revoke all on function public.get_friends_leaderboards_for_user(uuid, integer) from public, anon, authenticated;
grant execute on function public.get_friends_leaderboards_for_user(uuid, integer) to service_role;
