alter table public.itinerary_documents
  alter column journey_id drop not null;

alter table public.itinerary_documents
  drop constraint if exists itinerary_documents_journey_id_fkey;

alter table public.itinerary_documents
  add constraint itinerary_documents_journey_id_fkey
  foreign key (journey_id)
  references public.journeys(id)
  on delete set null;
