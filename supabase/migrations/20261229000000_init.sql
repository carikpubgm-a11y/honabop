-- Xonabop: makers, their orders, photos and a rate limiter.
--
-- Who may do what:
--   anon           nothing at all. Customers go through our own API routes.
--   authenticated  a maker reads their own rows, edits their own profile and
--                  moves their own orders with set_order_status().
--   service_role   our server, with the secret key.

-- Makers write their own price list straight from the browser. A list the app
-- cannot read would stop their customers from ordering, so it is refused here.
create function public.valid_price_entry(e jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(e -> 'amount') = 'number'
    and e ->> 'amount' ~ '^[0-9]{1,10}$'
    and (e -> 'amount') <= to_jsonb(1000000000)
    and jsonb_typeof(e -> 'supplier') = 'string'
    and length(e ->> 'supplier') <= 80
    and (e -> 'updatedAt' = 'null' or e ->> 'updatedAt' ~ '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),
    false
  );
$$;

create function public.valid_price_list(list jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    length(list::text) <= 20000
    and jsonb_typeof(list -> 'confirmed') = 'boolean'
    and jsonb_typeof(list -> 'laborPercent') = 'number'
    and list ->> 'laborPercent' ~ '^[0-9]{1,3}$'
    and (list -> 'laborPercent') <= to_jsonb(300)
    and (
      select bool_and(public.valid_price_entry(list #> string_to_array(path, '.')))
      from unnest(array[
        'materials.ldsp-white', 'materials.ldsp-oak', 'materials.mdf-film-matte', 'materials.mdf-film-oak',
        'materials.mirror', 'materials.mdf-painted', 'materials.veneer-oak', 'materials.glass-alu', 'materials.hdf',
        'hardware.economy.hinge', 'hardware.economy.slidePair', 'hardware.economy.handle',
        'hardware.medium.hinge', 'hardware.medium.slidePair', 'hardware.medium.handle',
        'hardware.premium.hinge', 'hardware.premium.slidePair', 'hardware.premium.handle',
        'rail', 'edgeBody', 'edgeFront', 'cutting', 'delivery', 'installation'
      ]) as path
    ),
    false
  );
$$;

create table public.makers (
  id uuid primary key default gen_random_uuid(),
  -- null: the open sample behind /demo, it cannot receive orders.
  user_id uuid unique references auth.users (id) on delete set null,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  name text not null check (length(btrim(name)) between 2 and 80),
  phone text check (phone ~ '^\+998[2-9][0-9]{8}$'),
  city text not null default '' check (length(city) <= 80),
  queue_days integer not null default 0 check (queue_days between 0 and 120),
  -- null: not edited yet, the app shows the sample price list.
  price_list jsonb check (price_list is null or public.valid_price_list(price_list)),
  last_order_no integer not null default 1000,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key,
  maker_id uuid not null references public.makers (id) on delete restrict,
  number integer not null,
  token text not null unique check (length(token) >= 32),
  idempotency_key uuid not null,
  -- Of the content sent with the key: the same key with other content is refused.
  fingerprint text not null,
  status text not null default 'new'
    check (status in ('new', 'accepted', 'cut', 'assembled', 'delivering', 'installed')),
  history jsonb not null,
  created_at timestamptz not null default now(),
  room jsonb not null,
  spec jsonb not null,
  selection jsonb not null,
  quote jsonb not null,
  customer jsonb not null,
  images jsonb not null default '[]',
  site_measured boolean not null,
  unique (maker_id, number),
  unique (maker_id, idempotency_key)
);

create index orders_by_maker on public.orders (maker_id, created_at desc);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null,
  primary key (key, window_start)
);

-- Supabase may grant everything on new tables to anon and authenticated.
revoke all on public.makers, public.orders, public.rate_limits from public, anon, authenticated;
grant select on public.makers, public.orders to authenticated;
grant update (slug, name, phone, city, queue_days, price_list) on public.makers to authenticated;
grant select, insert, update, delete on public.makers, public.orders, public.rate_limits to service_role;

alter table public.makers enable row level security;
alter table public.orders enable row level security;
-- No policies on purpose: only service_role gets in.
alter table public.rate_limits enable row level security;

create policy "maker reads own profile" on public.makers
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "maker edits own profile" on public.makers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "maker reads own orders" on public.orders
  for select to authenticated
  using (maker_id in (select id from public.makers where user_id = (select auth.uid())));

create function public.history_entry(p_status text) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'status', p_status,
    'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  );
$$;

-- One step forward adds to the history, one step back removes the last entry.
create function public.set_order_status(p_order uuid, p_status text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  steps constant text[] := array['new', 'accepted', 'cut', 'assembled', 'delivering', 'installed'];
  o public.orders;
  step integer;
begin
  select orders.* into o
    from public.orders
    join public.makers on makers.id = orders.maker_id
    where orders.id = p_order and makers.user_id = (select auth.uid())
    for update of orders;
  if not found then
    raise exception 'order not found' using errcode = 'P0002';
  end if;

  step := array_position(steps, p_status) - array_position(steps, o.status);
  if step = 0 then
    return o;
  elsif step = 1 and (p_status <> 'cut' or o.site_measured) then
    o.history := o.history || public.history_entry(p_status);
  elsif step = -1 then
    o.history := o.history - (-1);
  else
    raise exception 'status step not allowed' using errcode = 'P0001';
  end if;

  update public.orders set status = p_status, history = o.history where id = o.id returning * into o;
  return o;
end;
$$;

-- Numbers orders per maker and returns the first order again for a repeated key.
create function public.create_order(
  p_id uuid, p_maker uuid, p_key uuid, p_fingerprint text, p_token text, p_room jsonb, p_spec jsonb, p_selection jsonb,
  p_quote jsonb, p_customer jsonb, p_images jsonb, p_site_measured boolean
) returns public.orders
language plpgsql set search_path = '' as $$
declare
  o public.orders;
  next_no integer;
begin
  -- Locks the maker, so two taps cannot both miss the existing order.
  update public.makers set last_order_no = last_order_no where id = p_maker and user_id is not null;
  if not found then
    raise exception 'maker not found' using errcode = 'P0002';
  end if;

  select * into o from public.orders where maker_id = p_maker and idempotency_key = p_key;
  if found then
    return o;
  end if;

  update public.makers set last_order_no = last_order_no + 1 where id = p_maker returning last_order_no into next_no;
  insert into public.orders
    (id, maker_id, number, token, idempotency_key, fingerprint, history, room, spec, selection, quote, customer, images, site_measured)
  values
    (p_id, p_maker, next_no, p_token, p_key, p_fingerprint, jsonb_build_array(public.history_entry('new')),
     p_room, p_spec, p_selection, p_quote, p_customer, p_images, p_site_measured)
  returning * into o;
  return o;
end;
$$;

-- True while the caller is within the limit. Fixed windows, shared by all server instances.
create function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer) returns boolean
language plpgsql set search_path = '' as $$
declare
  current_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  total integer;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, current_window, 1)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into total;
  if total = 1 then
    delete from public.rate_limits where window_start < now() - interval '2 days';
  end if;
  return total <= p_limit;
end;
$$;

-- Every new account becomes a maker. Turn off open sign-ups in the dashboard.
create function public.add_maker_for_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.makers (user_id, slug, name)
  values (new.id, 'usta-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10), 'Yangi usta');
  return new;
end;
$$;

create trigger add_maker_after_sign_up after insert on auth.users
  for each row execute function public.add_maker_for_user();

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
-- Checked with the rights of whoever writes the row.
grant execute on function public.valid_price_entry(jsonb), public.valid_price_list(jsonb) to authenticated, service_role;
grant execute on function public.history_entry(text) to service_role;
grant execute on function public.create_order(uuid, uuid, uuid, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb, boolean) to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

insert into public.makers (slug, name) values ('namuna-usta', 'Namuna usta');

-- Photos: private, stored as <maker id>/<order id>/<file>, opened with signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('order-photos', 'order-photos', false, 600000, array['image/jpeg', 'image/png', 'image/webp']);

create policy "maker sees photos of own orders" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'order-photos'
    and (storage.foldername(name))[1] in (select id::text from public.makers where user_id = (select auth.uid()))
  );
