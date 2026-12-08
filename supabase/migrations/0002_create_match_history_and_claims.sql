-- Phase 1B.1: Match Persistence, Match History, Tournament History & Claim System
-- Target: willow-pavilion-dev (review before applying; do not auto-execute)
-- Note: Direct browser writes to match/tournament/invitation tables are revoked.
--       All writes go through Nitro server functions calling service_role-only RPCs.

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- 1.1 Tournaments (3-match series)
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid references auth.users (id) on delete set null,
  client_submission_id uuid not null,
  scoring_version text not null,
  role_ids text[] not null,
  participant_count smallint not null,
  status text not null default 'in_progress',
  champion_seat_index smallint,npm
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint tournaments_participant_count_range check (participant_count between 2 and 8),
  constraint tournaments_role_ids_length check (coalesce(array_length(role_ids, 1), 0) between 3 and 11),
  constraint tournaments_status_valid check (status in ('in_progress', 'completed')),
  constraint tournaments_champion_seat_valid check (
    champion_seat_index is null or (champion_seat_index >= 0 and champion_seat_index < participant_count)
  )
);

create unique index if not exists tournaments_host_submission_uidx
  on public.tournaments (host_user_id, client_submission_id)
  where host_user_id is not null;

create index if not exists tournaments_host_created_idx
  on public.tournaments (host_user_id, created_at desc)
  where host_user_id is not null;

-- 1.2 Tournament Seats (authoritative participant identity across all 3 matches)
create table if not exists public.tournament_seats (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  seat_index smallint not null,
  display_name text not null,
  crest_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  participant_kind text not null default 'local_guest',
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint tournament_seats_seat_range check (seat_index between 0 and 7),
  constraint tournament_seats_display_name_len check (char_length(trim(display_name)) between 1 and 50),
  constraint tournament_seats_kind_valid check (
    participant_kind in ('registered_host', 'registered_claimed', 'local_guest')
  ),
  constraint tournament_seats_guest_has_no_user check (
    participant_kind <> 'local_guest' or user_id is null
  )
);

create unique index if not exists tournament_seats_tournament_seat_uidx
  on public.tournament_seats (tournament_id, seat_index);

create unique index if not exists tournament_seats_tournament_user_uidx
  on public.tournament_seats (tournament_id, user_id)
  where user_id is not null;

create index if not exists tournament_seats_user_idx
  on public.tournament_seats (user_id, tournament_id)
  where user_id is not null;

-- 1.3 Matches (Quick matches and individual Tournament matches)
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  host_user_id uuid references auth.users (id) on delete set null,
  client_submission_id uuid not null,
  tournament_id uuid references public.tournaments (id) on delete cascade,
  tournament_match_index smallint,
  mode text not null,
  scoring_version text not null,
  role_ids text[] not null,
  rules_snapshot jsonb not null,
  participant_count smallint not null,
  winner_seat_index smallint not null,
  created_at timestamptz not null default now(),
  constraint matches_mode_valid check (mode in ('quick', 'tournament')),
  constraint matches_participant_count_range check (participant_count between 2 and 8),
  constraint matches_role_ids_length check (coalesce(array_length(role_ids, 1), 0) between 3 and 11),
  constraint matches_winner_seat_range check (winner_seat_index >= 0 and winner_seat_index < participant_count),
  constraint matches_tournament_fields_consistent check (
    (mode = 'quick' and tournament_id is null and tournament_match_index is null)
    or (mode = 'tournament' and tournament_id is not null and tournament_match_index between 1 and 3)
  )
);

create unique index if not exists matches_host_submission_uidx
  on public.matches (host_user_id, client_submission_id)
  where host_user_id is not null;

create unique index if not exists matches_tournament_match_index_uidx
  on public.matches (tournament_id, tournament_match_index)
  where tournament_id is not null;

create index if not exists matches_host_created_idx
  on public.matches (host_user_id, created_at desc)
  where host_user_id is not null;

-- 1.4 Match Participants (one row per seat per completed match)
create table if not exists public.match_participants (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  seat_index smallint not null,
  user_id uuid references auth.users (id) on delete set null,
  participant_kind text not null default 'local_guest',
  display_name text not null,
  crest_id text not null,
  skill_score numeric(6,2) not null,
  final_score numeric(6,2) not null,
  rank smallint not null,
  is_winner boolean not null default false,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint match_participants_match_id_id_uidx unique (match_id, id),
  constraint match_participants_seat_range check (seat_index between 0 and 7),
  constraint match_participants_display_name_len check (char_length(trim(display_name)) between 1 and 50),
  constraint match_participants_rank_range check (rank between 1 and 8),
  constraint match_participants_scores_non_negative check (skill_score >= 0 and final_score >= 0),
  constraint match_participants_kind_valid check (
    participant_kind in ('registered_host', 'registered_claimed', 'local_guest')
  ),
  constraint match_participants_guest_has_no_user check (
    participant_kind <> 'local_guest' or user_id is null
  )
);

create unique index if not exists match_participants_match_seat_uidx
  on public.match_participants (match_id, seat_index);

create unique index if not exists match_participants_match_user_uidx
  on public.match_participants (match_id, user_id)
  where user_id is not null;

create index if not exists match_participants_user_idx
  on public.match_participants (user_id, match_id)
  where user_id is not null;

-- 1.5 Match Picks (canonical player & role snapshots at match time)
create table if not exists public.match_picks (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null,
  match_participant_id uuid not null,
  pick_order smallint not null,
  role_id text not null,
  role_label text not null,
  player_id integer not null,
  player_snapshot jsonb not null,
  suitability smallint not null,
  contribution smallint not null,
  created_at timestamptz not null default now(),
  constraint match_picks_participant_same_match_fkey
    foreign key (match_id, match_participant_id)
    references public.match_participants (match_id, id)
    on delete cascade,
  constraint match_picks_pick_order_positive check (pick_order >= 1),
  constraint match_picks_suitability_range check (suitability between 0 and 100),
  constraint match_picks_contribution_non_negative check (contribution >= 0)
);

create unique index if not exists match_picks_participant_role_uidx
  on public.match_picks (match_participant_id, role_id);

-- Enforce single-deck uniqueness per match
create unique index if not exists match_picks_match_player_uidx
  on public.match_picks (match_id, player_id);

create index if not exists match_picks_match_idx
  on public.match_picks (match_id);

-- 1.6 Match Claim Invitations
create table if not exists public.match_claim_invitations (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  match_id uuid references public.matches (id) on delete cascade,
  tournament_id uuid references public.tournaments (id) on delete cascade,
  seat_index smallint not null,
  host_user_id uuid references auth.users (id) on delete set null,
  recipient_user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending',
  expires_at timestamptz not null,
  responded_at timestamptz,
  resend_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint match_claim_invitations_scope_valid check (scope in ('match', 'tournament')),
  constraint match_claim_invitations_target_consistent check (
    (scope = 'match' and match_id is not null and tournament_id is null)
    or (scope = 'tournament' and tournament_id is not null and match_id is null)
  ),
  constraint match_claim_invitations_seat_range check (seat_index between 0 and 7),
  constraint match_claim_invitations_status_valid check (
    status in ('pending', 'accepted', 'declined', 'expired', 'revoked')
  ),
  constraint match_claim_invitations_not_self check (
    host_user_id is null or recipient_user_id is null or host_user_id <> recipient_user_id
  ),
  constraint match_claim_invitations_resend_non_negative check (resend_count >= 0)
);

create unique index if not exists match_claim_invitations_pending_match_uidx
  on public.match_claim_invitations (match_id, seat_index, recipient_user_id)
  where scope = 'match' and status = 'pending';

create unique index if not exists match_claim_invitations_pending_tournament_uidx
  on public.match_claim_invitations (tournament_id, seat_index, recipient_user_id)
  where scope = 'tournament' and status = 'pending';

create index if not exists match_claim_invitations_recipient_idx
  on public.match_claim_invitations (recipient_user_id, status, expires_at)
  where recipient_user_id is not null;

create index if not exists match_claim_invitations_host_idx
  on public.match_claim_invitations (host_user_id, created_at desc)
  where host_user_id is not null;

-- 1.7 In-App Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  invitation_id uuid references public.match_claim_invitations (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_kind_valid check (
    kind in ('match_claim_invite', 'match_claim_accepted', 'match_claim_declined')
  )
);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, read_at, created_at desc);

-- ============================================================================
-- 2. RLS HELPER FUNCTIONS (Read-only, non-recursive)
-- ============================================================================

create or replace function public.can_view_tournament(p_tournament_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.tournaments t
      where t.id = p_tournament_id
        and t.host_user_id = auth.uid()
    )
    or exists (
      select 1
      from public.tournament_seats ts
      where ts.tournament_id = p_tournament_id
        and ts.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.match_claim_invitations inv
      where inv.scope = 'tournament'
        and inv.tournament_id = p_tournament_id
        and inv.recipient_user_id = auth.uid()
        and inv.status = 'pending'
        and inv.expires_at > pg_catalog.now()
    )
  );
$$;

revoke all on function public.can_view_tournament(uuid) from public, anon, authenticated;
grant execute on function public.can_view_tournament(uuid) to authenticated, service_role;

create or replace function public.can_view_tournament_seat(p_tournament_id uuid, p_seat_index smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.tournaments t
      where t.id = p_tournament_id
        and t.host_user_id = auth.uid()
    )
    or exists (
      select 1
      from public.tournament_seats ts
      where ts.tournament_id = p_tournament_id
        and ts.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.match_claim_invitations inv
      where inv.scope = 'tournament'
        and inv.tournament_id = p_tournament_id
        and inv.seat_index = p_seat_index
        and inv.recipient_user_id = auth.uid()
        and inv.status = 'pending'
        and inv.expires_at > pg_catalog.now()
    )
  );
$$;

revoke all on function public.can_view_tournament_seat(uuid, smallint) from public, anon, authenticated;
grant execute on function public.can_view_tournament_seat(uuid, smallint) to authenticated, service_role;

create or replace function public.can_view_match(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.matches m
      where m.id = p_match_id
        and (
          m.host_user_id = auth.uid()
          or (m.tournament_id is not null and public.can_view_tournament(m.tournament_id))
        )
    )
    or exists (
      select 1
      from public.match_participants mp
      where mp.match_id = p_match_id
        and mp.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.match_claim_invitations inv
      where inv.scope = 'match'
        and inv.match_id = p_match_id
        and inv.recipient_user_id = auth.uid()
        and inv.status = 'pending'
        and inv.expires_at > pg_catalog.now()
    )
  );
$$;

revoke all on function public.can_view_match(uuid) from public, anon, authenticated;
grant execute on function public.can_view_match(uuid) to authenticated, service_role;

create or replace function public.can_view_match_participant(p_match_id uuid, p_seat_index smallint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and (
    exists (
      select 1
      from public.matches m
      where m.id = p_match_id
        and (
          m.host_user_id = auth.uid()
          or (
            m.tournament_id is not null
            and (
              exists (
                select 1
                from public.tournaments t
                where t.id = m.tournament_id
                  and t.host_user_id = auth.uid()
              )
              or exists (
                select 1
                from public.tournament_seats ts
                where ts.tournament_id = m.tournament_id
                  and ts.user_id = auth.uid()
              )
              or exists (
                select 1
                from public.match_claim_invitations inv
                where inv.scope = 'tournament'
                  and inv.tournament_id = m.tournament_id
                  and inv.seat_index = p_seat_index
                  and inv.recipient_user_id = auth.uid()
                  and inv.status = 'pending'
                  and inv.expires_at > pg_catalog.now()
              )
            )
          )
        )
    )
    or exists (
      select 1
      from public.match_participants mp
      where mp.match_id = p_match_id
        and mp.user_id = auth.uid()
    )
    or exists (
      select 1
      from public.match_claim_invitations inv
      where inv.scope = 'match'
        and inv.match_id = p_match_id
        and inv.seat_index = p_seat_index
        and inv.recipient_user_id = auth.uid()
        and inv.status = 'pending'
        and inv.expires_at > pg_catalog.now()
    )
  );
$$;

revoke all on function public.can_view_match_participant(uuid, smallint) from public, anon, authenticated;
grant execute on function public.can_view_match_participant(uuid, smallint) to authenticated, service_role;

create or replace function public.can_view_match_participant_by_id(p_match_participant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.match_participants mp
    where mp.id = p_match_participant_id
      and public.can_view_match_participant(mp.match_id, mp.seat_index)
  );
$$;

revoke all on function public.can_view_match_participant_by_id(uuid) from public, anon, authenticated;
grant execute on function public.can_view_match_participant_by_id(uuid) to authenticated, service_role;

-- ============================================================================
-- 3. ROW LEVEL SECURITY & TABLE PRIVILEGES
-- ============================================================================

alter table public.tournaments enable row level security;
alter table public.tournament_seats enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;
alter table public.match_picks enable row level security;
alter table public.match_claim_invitations enable row level security;
alter table public.notifications enable row level security;

-- Revoke all direct writes from client roles; only SELECT is granted
revoke all on public.tournaments from public, anon, authenticated;
revoke all on public.tournament_seats from public, anon, authenticated;
revoke all on public.matches from public, anon, authenticated;
revoke all on public.match_participants from public, anon, authenticated;
revoke all on public.match_picks from public, anon, authenticated;
revoke all on public.match_claim_invitations from public, anon, authenticated;
revoke all on public.notifications from public, anon, authenticated;

grant select on public.tournaments to authenticated;
grant select on public.tournament_seats to authenticated;
grant select on public.matches to authenticated;
grant select on public.match_participants to authenticated;
grant select on public.match_picks to authenticated;
grant select on public.match_claim_invitations to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Tournaments
drop policy if exists "tournaments_select_authorized" on public.tournaments;
create policy "tournaments_select_authorized"
  on public.tournaments
  for select
  to authenticated
  using (public.can_view_tournament(id));

-- Tournament seats
drop policy if exists "tournament_seats_select_authorized" on public.tournament_seats;
create policy "tournament_seats_select_authorized"
  on public.tournament_seats
  for select
  to authenticated
  using (public.can_view_tournament_seat(tournament_id, seat_index));

-- Matches
drop policy if exists "matches_select_authorized" on public.matches;
create policy "matches_select_authorized"
  on public.matches
  for select
  to authenticated
  using (public.can_view_match(id));

-- Match participants
drop policy if exists "match_participants_select_authorized" on public.match_participants;
create policy "match_participants_select_authorized"
  on public.match_participants
  for select
  to authenticated
  using (public.can_view_match_participant(match_id, seat_index));

-- Match picks
drop policy if exists "match_picks_select_authorized" on public.match_picks;
create policy "match_picks_select_authorized"
  on public.match_picks
  for select
  to authenticated
  using (public.can_view_match_participant_by_id(match_participant_id));

-- Claim invitations (visible only to sender or recipient)
drop policy if exists "match_claim_invitations_select_parties" on public.match_claim_invitations;
create policy "match_claim_invitations_select_parties"
  on public.match_claim_invitations
  for select
  to authenticated
  using (auth.uid() = host_user_id or auth.uid() = recipient_user_id);

-- Notifications (private to recipient)
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "notifications_update_read_own" on public.notifications;
create policy "notifications_update_read_own"
  on public.notifications
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- 4. TRUSTED SERVER-ONLY WRITE FUNCTIONS (service_role ONLY)
-- ============================================================================

-- 4.1 Record a completed Quick or Tournament match atomically & idempotently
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
        status
      )
      values (
        p_host_user_id,
        p_tournament_submission_id,
        p_scoring_version,
        p_role_ids,
        v_participant_count,
        'in_progress'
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
  returning id into v_match_id;

  -- Insert participants and picks
  for v_participant in select * from jsonb_array_elements(p_participants)
  loop
    v_seat_idx := (v_participant ->> 'seat_index')::smallint;
    v_submitted_display_name := trim(v_participant ->> 'display_name');
    v_submitted_crest_id := coalesce(nullif(trim(v_participant ->> 'crest_id'), ''), 'lion');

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
      trim(v_participant ->> 'display_name'),
      coalesce(nullif(trim(v_participant ->> 'crest_id'), ''), 'lion'),
      (v_participant ->> 'skill_score')::numeric(6,2),
      (v_participant ->> 'final_score')::numeric(6,2),
      (v_participant ->> 'rank')::smallint,
      coalesce((v_participant ->> 'is_winner')::boolean, false),
      v_seat_claimed_at
    )
    returning id into v_match_participant_id;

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

      update public.tournaments
      set status = 'completed',
          champion_seat_index = v_champion_seat,
          completed_at = pg_catalog.now()
      where id = v_tournament_id;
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

-- 4.2 Create or resend a claim invitation (7-day expiry)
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

-- 4.3 Accept a claim invitation atomically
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
  v_inv public.match_claim_invitations%rowtype;
  v_updated_count integer;
  v_expected_match_count integer;
  v_seat_row public.tournament_seats%rowtype;
begin
  if p_invitation_id is null or p_recipient_user_id is null then
    return query select false, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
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

-- 4.4 Decline a claim invitation
create or replace function public.decline_claim_invitation(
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
  v_inv public.match_claim_invitations%rowtype;
begin
  if p_invitation_id is null or p_recipient_user_id is null then
    return query select false, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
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

  update public.match_claim_invitations
  set status = 'declined',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where id = v_inv.id;

  if v_inv.host_user_id is not null then
    insert into public.notifications (user_id, kind, invitation_id, payload)
    values (
      v_inv.host_user_id,
      'match_claim_declined',
      v_inv.id,
      jsonb_build_object(
        'scope', v_inv.scope,
        'seat_index', v_inv.seat_index,
        'recipient_user_id', p_recipient_user_id
      )
    );
  end if;

  return query select true, 'declined'::text, null::text;
end;
$$;

revoke all on function public.decline_claim_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.decline_claim_invitation(uuid, uuid) to service_role;

-- 4.5 Revoke a pending claim invitation (host only)
create or replace function public.revoke_claim_invitation(
  p_invitation_id uuid,
  p_host_user_id uuid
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
  v_inv public.match_claim_invitations%rowtype;
begin
  if p_invitation_id is null or p_host_user_id is null then
    return query select false, 'invalid'::text, 'INVALID_INPUT'::text;
    return;
  end if;

  select * into v_inv
  from public.match_claim_invitations inv
  where inv.id = p_invitation_id
  for update;

  if not found or v_inv.host_user_id is distinct from p_host_user_id then
    return query select false, 'not_found'::text, 'INVITATION_NOT_FOUND'::text;
    return;
  end if;

  if v_inv.status <> 'pending' then
    return query select false, v_inv.status, 'INVITATION_NOT_PENDING'::text;
    return;
  end if;

  update public.match_claim_invitations
  set status = 'revoked',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where id = v_inv.id;

  return query select true, 'revoked'::text, null::text;
end;
$$;

revoke all on function public.revoke_claim_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_claim_invitation(uuid, uuid) to service_role;
