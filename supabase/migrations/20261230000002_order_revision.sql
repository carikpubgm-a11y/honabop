-- Xonabop V2: how many times an order changed after its drawings could be printed.
-- Run after 20261230000001_hardware_rules_and_owner.sql.

-- Two steps on purpose. Orders that are already here keep null: nobody counted
-- their changes, and 0 would be a guess. Only orders placed from now on start at 0.
alter table public.orders add column revision integer check (revision >= 0);
alter table public.orders alter column revision set default 0;

-- Makers have no update right on public.orders: only our server counts, in saveMeasurement().
