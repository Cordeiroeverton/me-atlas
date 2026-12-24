create table public.atlas_places (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  place_id text not null check(length(place_id) between 1 and 500),
  place jsonb not null check(jsonb_typeof(place)='object' and octet_length(place::text)<4096),
  primary key(owner_id,place_id)
);
alter table public.atlas_places enable row level security;
revoke all on public.atlas_places from public, anon, authenticated;
grant select,insert,update,delete on public.atlas_places to authenticated;
create policy own_places on public.atlas_places for all to authenticated
  using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
