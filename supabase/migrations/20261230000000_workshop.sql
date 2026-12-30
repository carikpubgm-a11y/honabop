-- Xonabop V2: remnants, calendar, the maker's own shop and demo requests.
-- Run after 20261229000000_init.sql.
--
-- Who may do what:
--   anon           nothing. Visitors go through our own API routes.
--   authenticated  a maker reads and writes their own rows only. A site owner
--                  also reads demo requests and changes their status.
--   service_role   our server, with the secret key.

create function public.own_maker_id() returns uuid
language sql stable set search_path = '' as $$
  select id from public.makers where user_id = (select auth.uid());
$$;

-- Whoever runs the site. Added by hand in the dashboard: insert the user's id.
create table public.site_owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create function public.is_site_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_owners where user_id = (select auth.uid()));
$$;

create table public.remnants (
  id uuid primary key default gen_random_uuid(),
  -- Never sent by the browser: it may not even name this column.
  maker_id uuid not null default public.own_maker_id() references public.makers (id) on delete cascade,
  material text not null check (length(material) between 1 and 40),
  a integer not null check (a between 1 and 4000),
  b integer not null check (b between 1 and 4000),
  qty integer not null check (qty between 1 and 100),
  note text not null default '' check (length(note) <= 200),
  created_at timestamptz not null default now()
);
create index remnants_by_maker on public.remnants (maker_id, created_at desc);

-- Lets an event point only at an order of the same maker.
alter table public.orders add constraint orders_of_maker unique (maker_id, id);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  maker_id uuid not null default public.own_maker_id() references public.makers (id) on delete cascade,
  kind text not null check (kind in ('measure', 'delivery', 'install', 'other')),
  date date not null,
  -- HH:MM, null for the whole day.
  time text check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  order_id uuid,
  title text not null check (length(btrim(title)) between 1 and 120),
  note text not null default '' check (length(note) <= 500),
  done boolean not null default false,
  foreign key (maker_id, order_id) references public.orders (maker_id, id) on delete set null (order_id)
);
create index calendar_events_by_day on public.calendar_events (maker_id, date);

create table public.maker_sites (
  maker_id uuid primary key default public.own_maker_id() references public.makers (id) on delete cascade,
  headline text not null default '' check (length(headline) <= 80),
  about text not null default '' check (length(about) <= 1000),
  accent text not null check (accent ~* '^#[0-9a-f]{6}$'),
  -- A small picture inside the row: public, shown with the page, no storage bucket needed.
  logo jsonb check (
    logo is null
    or coalesce(length(logo ->> 'url') <= 270000 and logo ->> 'url' ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$', false)
  ),
  samples jsonb not null default '[]'
    check (jsonb_typeof(samples) = 'array' and jsonb_array_length(samples) <= 24 and length(samples::text) <= 3000),
  work_hours text not null default '' check (length(work_hours) <= 80),
  telegram text not null default '' check (telegram ~ '^([A-Za-z][A-Za-z0-9_]{3,31})?$')
);

create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 80),
  phone text not null check (phone ~ '^\+998[2-9][0-9]{8}$'),
  city text not null default '' check (length(city) <= 80),
  note text not null default '' check (length(note) <= 1000),
  status text not null default 'new' check (status in ('new', 'called', 'closed')),
  created_at timestamptz not null default now()
);
-- A double tap does not make two requests. The server treats this conflict as success.
create unique index demo_requests_once on public.demo_requests (phone, md5(name || chr(10) || city || chr(10) || note))
  where status = 'new';

-- Supabase may grant everything on new tables to anon and authenticated.
revoke all on public.site_owners, public.remnants, public.calendar_events, public.maker_sites, public.demo_requests
  from public, anon, authenticated;

grant select, delete on public.remnants, public.calendar_events to authenticated;
grant insert (material, a, b, qty, note), update (material, a, b, qty, note) on public.remnants to authenticated;
grant insert (kind, date, time, order_id, title, note, done), update (kind, date, time, order_id, title, note, done)
  on public.calendar_events to authenticated;
grant select on public.maker_sites to authenticated;
grant insert (headline, about, accent, logo, samples, work_hours, telegram),
  update (headline, about, accent, logo, samples, work_hours, telegram) on public.maker_sites to authenticated;
grant select, update (status) on public.demo_requests to authenticated;
grant select, insert, update, delete
  on public.site_owners, public.remnants, public.calendar_events, public.maker_sites, public.demo_requests to service_role;

alter table public.site_owners enable row level security;
alter table public.remnants enable row level security;
alter table public.calendar_events enable row level security;
alter table public.maker_sites enable row level security;
alter table public.demo_requests enable row level security;

create policy "maker keeps own remnants" on public.remnants
  for all to authenticated
  using (maker_id = (select public.own_maker_id()))
  with check (maker_id = (select public.own_maker_id()));

create policy "maker keeps own calendar" on public.calendar_events
  for all to authenticated
  using (maker_id = (select public.own_maker_id()))
  with check (maker_id = (select public.own_maker_id()));

create policy "maker keeps own site" on public.maker_sites
  for all to authenticated
  using (maker_id = (select public.own_maker_id()))
  with check (maker_id = (select public.own_maker_id()));

create policy "site owner reads demo requests" on public.demo_requests
  for select to authenticated
  using ((select public.is_site_owner()));

create policy "site owner answers demo requests" on public.demo_requests
  for update to authenticated
  using ((select public.is_site_owner()))
  with check ((select public.is_site_owner()));

revoke execute on function public.own_maker_id(), public.is_site_owner() from public, anon, authenticated;
grant execute on function public.own_maker_id(), public.is_site_owner() to authenticated;
