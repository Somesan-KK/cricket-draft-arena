-- Phase 1B.5c: Friends-Only Leaderboards Read RPC
-- Target: willow-pavilion-dev (Development only)
-- Purpose: Server-side aggregation of Highest Match Score and Cumulative Match Points
--          across the authenticated viewer and their accepted mutual friends.
-- Security: SECURITY DEFINER with empty search_path, granted exclusively to service_role.
--           Returns only public display fields (no user_id, email, or private match rows).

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
      max(mp.final_score)::numeric(12,2) as highest_score,
      sum(mp.final_score)::numeric(12,2) as cumulative_score,
      count(*)::integer as matches_played,
      (array_agg(m.created_at order by mp.final_score desc, m.created_at desc))[1] as best_match_at
    from eligible_users eu
    join public.match_participants mp
      on mp.user_id = eu.user_id
     and mp.participant_kind in ('registered_host', 'registered_claimed')
    join public.matches m
      on m.id = mp.match_id
    group by eu.user_id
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
