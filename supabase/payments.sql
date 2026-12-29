-- ── Card payments with Thawani ────────────────────────────────────────────
-- Run once in Supabase → SQL Editor, after setup.sql. Safe to run again.
-- It only adds columns and one function; nothing existing is changed or deleted.
--
-- How a card payment works:
--   1. The site saves the order with place_order_for_payment(), which returns the
--      order number plus a random pay token (only the customer who placed it gets it).
--   2. The `pay` Supabase function checks the token, totals the order from this table
--      (never from the browser) and opens a Thawani checkout session.
--   3. Thawani's webhook (`thawani-webhook`) and the customer's return to the site both
--      ask Thawani for the session and mark the order paid only when Thawani says so
--      and the amount matches.

alter table public.orders add column if not exists pay_token uuid not null default gen_random_uuid();
alter table public.orders add column if not exists payment_status text not null default 'none'
  check (payment_status in ('none', 'pending', 'paid', 'failed', 'cancelled'));
alter table public.orders add column if not exists payment_session text;
alter table public.orders add column if not exists payment_invoice text;
alter table public.orders add column if not exists paid_amount numeric(10, 3);
alter table public.orders add column if not exists paid_at timestamptz;
create index if not exists orders_payment_session on public.orders (payment_session) where payment_session is not null;

-- Admins see the payment columns like any other; only the Supabase functions (service role)
-- change them. Stop an admin edit from flipping an order to "paid" by mistake.
create or replace function public.guard_payment_columns() returns trigger
language plpgsql set search_path = public, pg_temp
as $$
begin
  -- The Supabase functions use the service role; the SQL editor runs as postgres (for manual fixes).
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') and (
       new.payment_status is distinct from old.payment_status
    or new.payment_session is distinct from old.payment_session
    or new.payment_invoice is distinct from old.payment_invoice
    or new.paid_amount is distinct from old.paid_amount
    or new.paid_at is distinct from old.paid_at
    or new.pay_token is distinct from old.pay_token) then
    raise exception 'payment_columns_are_read_only' using errcode = '42501';
  end if;
  return new;
end
$$;
drop trigger if exists orders_guard_payment on public.orders;
create trigger orders_guard_payment before update on public.orders
  for each row execute function public.guard_payment_columns();

/*
  place_order_for_payment(payload) — same input and checks as place_order(), and
  returns { id, subtotal, payToken } so the customer can pay by card for this order.
*/
create or replace function public.place_order_for_payment(payload jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  r jsonb := public.place_order(payload);
begin
  return r || jsonb_build_object('payToken',
    (select o.pay_token from public.orders o where o.id = (r ->> 'id')::bigint));
end
$$;
-- Closed by default since 2026-12-29: while Thawani is in UAT (test) mode, anyone could call this
-- directly and mark an order paid with a test card, even with the card button hidden.
-- Open it only once the LIVE keys are set (tools/set-thawani-live.ps1), by running:
--   grant execute on function public.place_order_for_payment(jsonb) to anon, authenticated;
revoke all on function public.place_order_for_payment(jsonb) from public, anon, authenticated;
