-- Phase 1B.5b.1.1: Fix PL/pgSQL column-vs-OUT-variable ambiguity (SQLSTATE 42702)
-- in claim invitation RPCs by adding explicit table aliases and qualifying all
-- column references in UPDATE statements inside RETURNS TABLE functions.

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
      and mp.user_id is null;

    get diagnostics v_updated_count = row_count;
    if v_updated_count <> 1 then
      return query select false, v_inv.status, 'SEAT_ALREADY_CLAIMED'::text;
      return;
    end if;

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
    update public.match_claim_invitations as inv
    set status = 'expired',
        updated_at = pg_catalog.now()
    where inv.id = v_inv.id;

    return query select false, 'expired'::text, 'INVITATION_EXPIRED'::text;
    return;
  end if;

  update public.match_claim_invitations as inv
  set status = 'declined',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where inv.id = v_inv.id;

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

  update public.match_claim_invitations as inv
  set status = 'revoked',
      responded_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  where inv.id = v_inv.id;

  return query select true, 'revoked'::text, null::text;
end;
$$;

revoke all on function public.revoke_claim_invitation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.revoke_claim_invitation(uuid, uuid) to service_role;
