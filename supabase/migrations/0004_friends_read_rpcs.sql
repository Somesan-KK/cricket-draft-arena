-- Phase 1B.5a: Narrow SECURITY DEFINER Read RPCs for Friends Overview & Pair Status
-- Target: willow-pavilion-dev (review before applying; do not auto-execute)
-- Note: Preserves zero direct SELECT privileges for service_role on profiles and friendships.
--       All server-side reads go through service_role-only, narrowly scoped RPCs.

-- ============================================================================
-- 1. FRIENDS OVERVIEW READ RPC (service_role ONLY)
-- ============================================================================

create or replace function public.get_friends_overview_for_user(
  p_user_id uuid
)
returns table (
  friendship_id uuid,
  status text,
  requester_id uuid,
  addressee_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  accepted_at timestamptz,
  other_user_id uuid,
  other_username text,
  other_display_name text,
  other_avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    f.id as friendship_id,
    f.status,
    f.requester_id,
    f.addressee_id,
    f.created_at,
    f.updated_at,
    f.accepted_at,
    op.id as other_user_id,
    op.username as other_username,
    op.display_name as other_display_name,
    op.avatar_url as other_avatar_url
  from public.friendships f
  join public.profiles op
    on op.id = case
      when f.user_low_id = p_user_id then f.user_high_id
      else f.user_low_id
    end
  where p_user_id is not null
    and exists (select 1 from public.profiles self_p where self_p.id = p_user_id)
    and (f.user_low_id = p_user_id or f.user_high_id = p_user_id)
    and f.status in ('pending', 'accepted')
  order by f.updated_at desc, f.created_at desc;
$$;

revoke all on function public.get_friends_overview_for_user(uuid) from public, anon, authenticated;
grant execute on function public.get_friends_overview_for_user(uuid) to service_role;

-- ============================================================================
-- 2. EXACT-PAIR RELATIONSHIP STATUS RPC (service_role ONLY)
-- ============================================================================

create or replace function public.get_friendship_status_for_pair(
  p_actor_id uuid,
  p_other_user_id uuid
)
returns table (
  friendship_id uuid,
  relationship text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when p_actor_id is null or p_other_user_id is null then null::uuid
      when p_actor_id = p_other_user_id then null::uuid
      when f.status in ('accepted', 'pending') then f.id
      else null::uuid
    end as friendship_id,
    case
      when p_actor_id is null or p_other_user_id is null then 'none'::text
      when p_actor_id = p_other_user_id then 'self'::text
      when f.status = 'accepted' then 'friends'::text
      when f.status = 'pending' and f.requester_id = p_actor_id then 'outgoing_pending'::text
      when f.status = 'pending' then 'incoming_pending'::text
      else 'none'::text
    end as relationship
  from (select 1) as anchor
  left join public.friendships f
    on p_actor_id is not null
   and p_other_user_id is not null
   and p_actor_id <> p_other_user_id
   and f.user_low_id = least(p_actor_id, p_other_user_id)
   and f.user_high_id = greatest(p_actor_id, p_other_user_id);
$$;

revoke all on function public.get_friendship_status_for_pair(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_friendship_status_for_pair(uuid, uuid) to service_role;
