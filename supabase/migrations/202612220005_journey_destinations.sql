alter table public.locations
  add column if not exists description text,
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists sort_order integer not null default 0,
  add column if not exists cover_url text;

alter table public.locations
  drop constraint if exists locations_valid_dates;

alter table public.locations
  add constraint locations_valid_dates check (
    end_date is null or start_date is null or end_date >= start_date
  );

alter table public.media
  add column if not exists display_order integer not null default 0,
  add column if not exists thumbnail_path text,
  add column if not exists original_path text,
  add column if not exists captured_at timestamptz,
  add column if not exists caption text;

create index if not exists locations_journey_order_idx
  on public.locations(journey_id, sort_order asc, start_date asc);

create index if not exists media_location_order_idx
  on public.media(location_id, display_order asc);
