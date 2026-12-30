-- Xonabop: Telegram messages. New orders go to the maker, status changes to the customer.
-- Run after 20261230000001_hardware_rules_and_owner.sql.
--
-- Who may do what:
--   anon           nothing.
--   authenticated  a maker sees that their own Telegram is connected, asks for a
--                  one-time code and disconnects. The chat number stays hidden.
--   service_role   our server: connects chats and decides who gets a message.

create table public.telegram_makers (
  maker_id uuid primary key references public.makers (id) on delete cascade,
  chat_id bigint not null,
  linked_at timestamptz not null default now()
);

-- One open code per maker, stored hashed. Asking again cancels the old one.
create table public.telegram_codes (
  maker_id uuid primary key references public.makers (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null
);

create table public.telegram_customers (
  order_id uuid not null references public.orders (id) on delete cascade,
  chat_id bigint not null,
  linked_at timestamptz not null default now(),
  primary key (order_id, chat_id)
);

-- What was already announced, so nobody gets the same message twice.
create table public.telegram_notices (
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  sent_at timestamptz not null default now(),
  primary key (order_id, status)
);

revoke all on public.telegram_makers, public.telegram_codes, public.telegram_customers, public.telegram_notices
  from public, anon, authenticated;
grant select (maker_id, linked_at), delete on public.telegram_makers to authenticated;
grant select, insert, update, delete
  on public.telegram_makers, public.telegram_codes, public.telegram_customers, public.telegram_notices to service_role;

alter table public.telegram_makers enable row level security;
-- No policies on the other three on purpose: only service_role gets in.
alter table public.telegram_codes enable row level security;
alter table public.telegram_customers enable row level security;
alter table public.telegram_notices enable row level security;

create policy "maker sees own telegram" on public.telegram_makers
  for select to authenticated using (maker_id = (select public.own_maker_id()));
create policy "maker disconnects own telegram" on public.telegram_makers
  for delete to authenticated using (maker_id = (select public.own_maker_id()));

create function public.telegram_hash(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_code, 'UTF8')), 'hex');
$$;

-- For the signed-in maker: a code for t.me/<bot>?start=m_<code>, good for 15 minutes and one use.
create function public.telegram_new_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  maker uuid := public.own_maker_id();
  code text := replace(gen_random_uuid()::text, '-', '');
begin
  if maker is null then
    raise exception 'maker not found' using errcode = 'P0002';
  end if;
  insert into public.telegram_codes (maker_id, code_hash, expires_at)
  values (maker, public.telegram_hash(code), now() + interval '15 minutes')
  on conflict (maker_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return code;
end;
$$;

-- Returns the workshop's name, or null when the code is wrong, used or late.
create function public.telegram_connect_maker(p_code text, p_chat bigint) returns text
language plpgsql set search_path = '' as $$
declare
  maker uuid;
begin
  delete from public.telegram_codes
    where code_hash = public.telegram_hash(p_code) and expires_at > now()
    returning maker_id into maker;
  if maker is null then
    return null;
  end if;
  insert into public.telegram_makers (maker_id, chat_id) values (maker, p_chat)
  on conflict (maker_id) do update set chat_id = excluded.chat_id, linked_at = now();
  return (select name from public.makers where id = maker);
end;
$$;

-- Whoever holds the order's secret link may follow it, five chats at most.
-- Returns the number and status, or null when there is no such order or no room.
create function public.telegram_connect_order(p_token text, p_chat bigint) returns jsonb
language plpgsql set search_path = '' as $$
declare
  o public.orders;
begin
  -- Locked, so two taps at once cannot both count the same free place.
  select * into o from public.orders where token = p_token for update;
  if not found then
    return null;
  end if;
  if (select count(*) from public.telegram_customers where order_id = o.id and chat_id <> p_chat) >= 5 then
    return null;
  end if;
  insert into public.telegram_customers (order_id, chat_id) values (o.id, p_chat) on conflict do nothing;
  return jsonb_build_object('number', o.number, 'status', o.status);
end;
$$;

create function public.telegram_disconnect(p_chat bigint) returns void
language sql set search_path = '' as $$
  delete from public.telegram_makers where chat_id = p_chat;
  delete from public.telegram_customers where chat_id = p_chat;
$$;

-- The chats to write to about this status, as a JSON array. Empty when nobody
-- is connected or it was announced before. 'new' goes to the maker.
create function public.telegram_claim(p_order uuid, p_status text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  chats jsonb;
begin
  if p_status = 'new' then
    select jsonb_agg(t.chat_id) into chats
      from public.telegram_makers t join public.orders o on o.maker_id = t.maker_id where o.id = p_order;
  else
    select jsonb_agg(chat_id) into chats from public.telegram_customers where order_id = p_order;
  end if;
  if chats is null then
    return '[]';
  end if;
  insert into public.telegram_notices (order_id, status) values (p_order, p_status) on conflict do nothing;
  if not found then
    return '[]';
  end if;
  return chats;
end;
$$;

-- Nothing got through: the next attempt may try again.
create function public.telegram_release(p_order uuid, p_status text) returns void
language sql set search_path = '' as $$
  delete from public.telegram_notices where order_id = p_order and status = p_status;
$$;

revoke execute on function
  public.telegram_hash(text), public.telegram_new_code(), public.telegram_connect_maker(text, bigint),
  public.telegram_connect_order(text, bigint), public.telegram_disconnect(bigint),
  public.telegram_claim(uuid, text), public.telegram_release(uuid, text)
  from public, anon, authenticated;
grant execute on function public.telegram_new_code() to authenticated;
grant execute on function
  public.telegram_hash(text), public.telegram_connect_maker(text, bigint), public.telegram_connect_order(text, bigint),
  public.telegram_disconnect(bigint), public.telegram_claim(uuid, text), public.telegram_release(uuid, text)
  to service_role;
