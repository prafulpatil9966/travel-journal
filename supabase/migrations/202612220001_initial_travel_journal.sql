create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  destination text,
  start_date date,
  end_date date,
  cover_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint journeys_valid_dates check (end_date is null or start_date is null or end_date >= start_date)
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid references public.journeys(id) on delete cascade,
  title text not null,
  body text,
  entry_date date,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint journal_entries_private_journey check (
    journey_id is null or exists (
      select 1 from public.journeys j
      where j.id = journey_id and j.user_id = auth.uid()
    )
  )
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid references public.journeys(id) on delete cascade,
  name text not null,
  country text,
  latitude double precision,
  longitude double precision,
  visit_date date,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint locations_valid_coordinates check (
    (latitude is null and longitude is null)
    or (latitude between -90 and 90 and longitude between -180 and 180)
  ),
  constraint locations_private_journey check (
    journey_id is null or exists (
      select 1 from public.journeys j
      where j.id = journey_id and j.user_id = auth.uid()
    )
  )
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid references public.journeys(id) on delete cascade,
  journal_entry_id uuid references public.journal_entries(id) on delete cascade,
  location_id uuid references public.locations(id) on delete set null,
  storage_path text not null,
  media_type text not null check (media_type in ('photo', 'video')),
  caption text,
  taken_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint media_private_journey check (
    journey_id is null or exists (
      select 1 from public.journeys j
      where j.id = journey_id and j.user_id = auth.uid()
    )
  )
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid references public.journeys(id) on delete cascade,
  description text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'USD',
  category text,
  spent_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint expenses_private_journey check (
    journey_id is null or exists (
      select 1 from public.journeys j
      where j.id = journey_id and j.user_id = auth.uid()
    )
  )
);

create index journeys_user_created_idx on public.journeys(user_id, created_at desc);
create index journal_entries_user_date_idx on public.journal_entries(user_id, entry_date desc);
create index journal_entries_journey_idx on public.journal_entries(journey_id);
create index locations_user_idx on public.locations(user_id);
create index locations_journey_idx on public.locations(journey_id);
create index media_user_created_idx on public.media(user_id, created_at desc);
create index media_journey_idx on public.media(journey_id);
create index media_entry_idx on public.media(journal_entry_id);
create index expenses_user_idx on public.expenses(user_id);
create index expenses_journey_idx on public.expenses(journey_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.journeys enable row level security;
alter table public.journal_entries enable row level security;
alter table public.locations enable row level security;
alter table public.media enable row level security;
alter table public.expenses enable row level security;

create policy "profiles are private" on public.profiles
for all using (id = auth.uid()) with check (id = auth.uid());

create policy "journeys are private" on public.journeys
for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "journal entries are private" on public.journal_entries
for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "locations are private" on public.locations
for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "media is private" on public.media
for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "expenses are private" on public.expenses
for all using (user_id = auth.uid()) with check (user_id = auth.uid());
