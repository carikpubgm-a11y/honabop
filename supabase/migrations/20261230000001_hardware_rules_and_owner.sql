-- Xonabop V2: each maker's own fastener rules, and the list of makers for the site owner.
-- Run after 20261230000000_workshop.sql.

-- null: the unconfirmed defaults. The app checks the content and refuses to price with a broken one.
alter table public.makers add column hardware_rules jsonb
  check (hardware_rules is null or (jsonb_typeof(hardware_rules) = 'object' and length(hardware_rules::text) <= 4000));
grant update (hardware_rules) on public.makers to authenticated;

-- A function, not a policy on public.makers: a policy would also open prices and
-- phones, and a maker who owns the site would see more than one "own" row.
create function public.list_makers()
returns table (id uuid, slug text, name text, city text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.slug, m.name, m.city, m.created_at
  from public.makers m
  where public.is_site_owner()
  order by m.created_at desc;
$$;
revoke execute on function public.list_makers() from public, anon, authenticated;
grant execute on function public.list_makers() to authenticated;
