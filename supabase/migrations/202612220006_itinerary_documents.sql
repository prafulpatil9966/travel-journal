create table if not exists public.itinerary_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  journey_id uuid not null references public.journeys(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  title text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists itinerary_documents_user_idx
  on public.itinerary_documents(user_id, created_at desc);

create index if not exists itinerary_documents_journey_idx
  on public.itinerary_documents(journey_id, created_at desc);

alter table public.itinerary_documents enable row level security;

drop policy if exists "itinerary documents are private" on public.itinerary_documents;
create policy "itinerary documents are private"
  on public.itinerary_documents
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'travel-media',
  'travel-media',
  false,
  5368709120,
  array[
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = (
    select array_cat(
      coalesce(storage.buckets.allowed_mime_types, array[]::text[]),
      excluded.allowed_mime_types
    )
  );

drop policy if exists "Users view their own travel media" on storage.objects;
create policy "Users view their own travel media"
  on storage.objects for select
  using (
    bucket_id = 'travel-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users upload their own travel media" on storage.objects;
create policy "Users upload their own travel media"
  on storage.objects for insert
  with check (
    bucket_id = 'travel-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users update their own travel media" on storage.objects;
create policy "Users update their own travel media"
  on storage.objects for update
  using (
    bucket_id = 'travel-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'travel-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users delete their own travel media" on storage.objects;
create policy "Users delete their own travel media"
  on storage.objects for delete
  using (
    bucket_id = 'travel-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
