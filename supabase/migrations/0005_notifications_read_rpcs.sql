-- Phase 1B.5b.1: Narrow SECURITY DEFINER Read RPCs for Notifications Foundation
-- Target: willow-pavilion-dev (review before applying; do not auto-execute)
-- Note: Preserves zero direct SELECT privileges for service_role on notifications/profiles/friendships/claims.
--       All mark-read updates use existing authenticated RLS + column-level UPDATE(read_at) grant.

-- ============================================================================
-- 1. UNREAD NOTIFICATION COUNT RPC (service_role ONLY)
-- ============================================================================

create or replace function public.get_unread_notification_count_for_user(
  p_user_id uuid
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select count(*)::integer
      from public.notifications n
      where p_user_id is not null
        and exists (
          select 1
          from public.profiles self_p
          where self_p.id = p_user_id
        )
        and n.user_id = p_user_id
        and n.read_at is null
    ),
    0
  );
$$;

revoke all on function public.get_unread_notification_count_for_user(uuid) from public, anon, authenticated;
grant execute on function public.get_unread_notification_count_for_user(uuid) to service_role;

-- ============================================================================
-- 2. AUTHORITATIVE NOTIFICATION LISTING RPC (service_role ONLY)
-- ============================================================================
-- Resolves live friendship/claim statuses and public counterparty profile fields
-- directly from authoritative tables rather than trusting notification payload JSON.

create or replace function public.get_notifications_for_user(
  p_user_id uuid,
  p_limit integer default 30,
  p_unread_only boolean default false
)
returns table (
  id uuid,
  kind text,
  read_at timestamptz,
  created_at timestamptz,
  friendship_id uuid,
  friendship_status text,
  invitation_id uuid,
  invitation_scope text,
  invitation_match_id uuid,
  invitation_tournament_id uuid,
  invitation_seat_index smallint,
  invitation_status text,
  invitation_expires_at timestamptz,
  actor_user_id uuid,
  actor_username text,
  actor_display_name text,
  actor_avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  with target_user as (
    select p.id
    from public.profiles p
    where p_user_id is not null
      and p.id = p_user_id
  ),
  base as (
    select
      n.id,
      n.kind,
      n.read_at,
      n.created_at,
      f.id as friendship_id,
      f.status as friendship_status,
      inv.id as invitation_id,
      inv.scope as invitation_scope,
      inv.match_id as invitation_match_id,
      inv.tournament_id as invitation_tournament_id,
      inv.seat_index as invitation_seat_index,
      case
        when inv.id is null then null::text
        when inv.status = 'pending' and inv.expires_at <= pg_catalog.now() then 'expired'::text
        else inv.status
      end as invitation_status,
      inv.expires_at as invitation_expires_at,
      case
        when n.kind in ('friend_request_received', 'friend_request_accepted') and f.id is not null then
          case
            when f.user_low_id = p_user_id then f.user_high_id
            else f.user_low_id
          end
        when n.kind = 'match_claim_invite' and inv.id is not null then
          inv.host_user_id
        when n.kind in ('match_claim_accepted', 'match_claim_declined') and inv.id is not null then
          inv.recipient_user_id
        else null::uuid
      end as resolved_actor_id
    from public.notifications n
    join target_user tu on tu.id = n.user_id
    left join public.friendships f
      on f.id = n.friendship_id
     and (f.user_low_id = p_user_id or f.user_high_id = p_user_id)
    left join public.match_claim_invitations inv
      on inv.id = n.invitation_id
     and (inv.host_user_id = p_user_id or inv.recipient_user_id = p_user_id)
    where not coalesce(p_unread_only, false)
       or n.read_at is null
    order by n.created_at desc, n.id desc
    limit least(greatest(coalesce(p_limit, 30), 1), 100)
  )
  select
    b.id,
    b.kind,
    b.read_at,
    b.created_at,
    b.friendship_id,
    b.friendship_status,
    b.invitation_id,
    b.invitation_scope,
    b.invitation_match_id,
    b.invitation_tournament_id,
    b.invitation_seat_index,
    b.invitation_status,
    b.invitation_expires_at,
    cp.id as actor_user_id,
    cp.username as actor_username,
    cp.display_name as actor_display_name,
    cp.avatar_url as actor_avatar_url
  from base b
  left join public.profiles cp on cp.id = b.resolved_actor_id
  order by b.created_at desc, b.id desc;
$$;

revoke all on function public.get_notifications_for_user(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.get_notifications_for_user(uuid, integer, boolean) to service_role;
