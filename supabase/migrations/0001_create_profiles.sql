-- Phase 1A: Private User Profiles & Auth Trigger (Hardened)
-- Target: willow-pavilion-dev

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  constraint profiles_display_name_length check (char_length(trim(display_name)) between 1 and 50),
  constraint profiles_avatar_url_protocol check (avatar_url is null or avatar_url ~* '^https?://')
);

-- Enforce case-insensitive uniqueness on username
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));

-- Maintain updated_at and protect immutable columns on update
create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id = old.id;
  new.created_at = old.created_at;
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.set_profile_updated_at() from public, anon, authenticated;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_profile_updated_at();

-- Automatically create a profile for new email/password and OAuth users.
-- Never blocks auth.users insertion if unexpected profile constraints occur.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  supplied_username text;
  raw_username text;
  cleaned_base text;
  suffix text;
  candidate_username text;
  candidate_display_name text;
  raw_avatar text;
  candidate_avatar text;
begin
  suffix := substr(replace(new.id::text, '-', ''), 1, 6);
  supplied_username := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'username', ''))), '');

  raw_username := coalesce(
    supplied_username,
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'player'
  );

  cleaned_base := regexp_replace(lower(trim(raw_username)), '[^a-z0-9_]', '_', 'g');
  cleaned_base := regexp_replace(cleaned_base, '^_+|_+$', '', 'g');

  if char_length(cleaned_base) < 3 then
    cleaned_base := 'player';
  end if;

  -- Only honor exact supplied username if it already matched valid format before sanitization
  if supplied_username is not null
     and cleaned_base = supplied_username
     and char_length(cleaned_base) between 3 and 24
     and not exists (
       select 1 from public.profiles p where lower(p.username) = lower(cleaned_base)
     ) then
    candidate_username := cleaned_base;
  else
    candidate_username := left(cleaned_base, 17) || '_' || suffix;
    if exists (
      select 1 from public.profiles p where lower(p.username) = lower(candidate_username)
    ) then
      candidate_username := 'p_' || substr(replace(new.id::text, '-', ''), 1, 16);
    end if;
  end if;

  candidate_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    candidate_username
  );
  candidate_display_name := left(candidate_display_name, 50);

  raw_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture',
    ''
  )), '');
  if raw_avatar is not null and raw_avatar ~* '^https?://' then
    candidate_avatar := left(raw_avatar, 500);
  else
    candidate_avatar := null;
  end if;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, candidate_username, candidate_display_name, candidate_avatar)
  on conflict (id) do nothing;

  return new;
exception
  when others then
    -- Fallback 1: deterministic id-derived username
    begin
      insert into public.profiles (id, username, display_name, avatar_url)
      values (
        new.id,
        'p_' || substr(replace(new.id::text, '-', ''), 1, 16),
        coalesce(nullif(left(trim(candidate_display_name), 50), ''), 'Pavilion Player'),
        null
      )
      on conflict (id) do nothing;
    exception
      when others then
        -- Fallback 2: clock-salted unique username so auth signup never fails
        begin
          insert into public.profiles (id, username, display_name, avatar_url)
          values (
            new.id,
            'u_' || substr(md5(new.id::text || pg_catalog.clock_timestamp()::text), 1, 16),
            'Pavilion Player',
            null
          )
          on conflict (id) do nothing;
        exception
          when others then
            raise warning 'handle_new_user failed for user % (sqlstate %)', new.id, sqlstate;
        end;
    end;
    return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Row Level Security & Column-Level Privileges: Private by default
alter table public.profiles enable row level security;

revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
