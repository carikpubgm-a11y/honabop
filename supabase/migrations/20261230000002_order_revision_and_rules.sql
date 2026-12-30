-- Xonabop V2: how many times an order changed after its drawings could be printed,
-- and the fastener rules it was cut by.
-- Run after 20261230000001_hardware_rules_and_owner.sql.

-- Two steps on purpose. Orders that are already here keep null: nobody counted
-- their changes, and 0 would be a guess. Only orders placed from now on start at 0.
alter table public.orders add column revision integer check (revision >= 0);
alter table public.orders alter column revision set default 0;

-- Makers have no update right on public.orders: only our server counts, in saveMeasurement().

-- The rules of the maker at the moment of cutting. Drilled holes do not move when
-- the maker changes the rules later. Orders cut before today keep null: nobody
-- wrote down their rules. Makers cannot write this column either.
alter table public.orders add column cut_rules jsonb;

-- What an order is cut by when its maker never saved any rules: DEFAULT_HARDWARE_RULES
-- of src/lib/contracts/hardware.ts. A test compares the two.
create function public.default_hardware_rules() returns jsonb
language sql immutable set search_path = '' as $$
  select '{"carcassJoint": {"outerSides": "confirmat", "endMm": 50, "maxStepMm": 300, "min": 2}, "dowels": {"perJoint": 2, "minJointMm": 250}, "shelfPins": {"perShelf": 4, "extraFromMm": 900}, "hinges": {"byHeight": [{"upToMm": 900, "count": 2}, {"upToMm": 1600, "count": 3}, {"upToMm": 2000, "count": 4}, {"upToMm": 3000, "count": 5}], "heavyKg": 22, "endMm": 100, "screwsPerHinge": 4}, "slides": {"screwsPerPair": 12}, "handles": {"screwsPerHandle": 2}, "hangingRail": {"holdersPerRail": 2, "screwsPerHolder": 2}, "nails": {"stepMm": 150, "endMm": 20}, "legs": {"maxStepMm": 800, "screwsPerLeg": 4}, "wallBrackets": {"fromHeightMm": 1200, "maxStepMm": 900, "min": 2, "screwsPerBracket": 2}, "unitBolts": {"perJoint": 4}, "worktopScrews": {"perStretcher": 2}, "boardScrews": {"perJoint": 4}, "confirmed": false}'::jsonb;
$$;
revoke execute on function public.default_hardware_rules() from public, anon, authenticated;

-- As in 20261229000000_init.sql, with cut_rules. Rights given there stay.
create or replace function public.set_order_status(p_order uuid, p_status text) returns public.orders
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
    if p_status = 'cut' then
      select coalesce(makers.hardware_rules, public.default_hardware_rules()) into o.cut_rules
        from public.makers where makers.id = o.maker_id;
    end if;
  elsif step = -1 then
    o.history := o.history - (-1);
    if o.status = 'cut' then
      o.cut_rules := null;
    end if;
  else
    raise exception 'status step not allowed' using errcode = 'P0001';
  end if;

  update public.orders set status = p_status, history = o.history, cut_rules = o.cut_rules where id = o.id returning * into o;
  return o;
end;
$$;
