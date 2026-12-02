-- Phase 1A: Private User Profiles & Auth Trigger
-- Target: willow-pavilion-dev

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  constraint profiles_display_name_length check (char_length(trim(display_name)) between 1 and 50)
);

-- Enforce case-insensitive uniqueness on username
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));

-- Maintain updated_at automatically
create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
set search_path = public
as $$
declare
  raw_username text;
  cleaned_base text;
  suffix text;
  candidate_username text;
  candidate_display_name text;
  candidate_avatar text;
begin
  suffix := substr(replace(new.id::text, '-', ''), 1, 6);

  raw_username := coalesce(
    new.raw_user_meta_data ->> 'username',
    split_part(coalesce(new.email, ''), '@', 1),
    'player'
  );

  cleaned_base := regexp_replace(lower(trim(raw_username)), '[^a-z0-9_]', '_', 'g');
  cleaned_base := regexp_replace(cleaned_base, '^_+|_+$', '', 'g');

  if char_length(cleaned_base) < 3 then
    cleaned_base := 'player';
  end if;

  -- Try exact cleaned username if explicitly supplied and valid; otherwise append collision-safe suffix
  if (new.raw_user_meta_data ->> 'username') is not null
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

  candidate_avatar := nullif(trim(coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture',
    ''
  )), '');

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, candidate_username, candidate_display_name, candidate_avatar)
  on conflict (id) do nothing;

  return new;
exception
  when others then
    -- Fallback attempt with guaranteed-unique id-derived username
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
        raise warning 'handle_new_user failed for user %: %', new.id, sqlerrm;
    end;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Row Level Security: Private by default
alter table public.profiles enable row level security;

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
