/**
 * Saves an order in Nooma's admin database through the public place_order()
 * function (supabase/setup.sql). Only ids and quantities are sent — the
 * database looks the prices up itself.
 */
import type { Locale } from '~/config/site';
import type { CartLine, CustomerDetails } from './order';

export interface Backend {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface OrderPayload {
  locale: Locale;
  giftNote?: string;
  customer: CustomerDetails;
  lines: Pick<CartLine, 'productId' | 'colourId' | 'sizeId' | 'qty'>[];
}

export function orderPayload(
  lines: CartLine[],
  customer: CustomerDetails,
  locale: Locale,
  giftNote?: string,
): OrderPayload {
  const note = giftNote?.trim();
  return {
    locale,
    ...(note ? { giftNote: note } : {}),
    customer,
    lines: lines.map(({ productId, colourId, sizeId, qty }) => ({ productId, colourId, sizeId, qty })),
  };
}

export interface PlacedOrder {
  id: number;
  /** Lets this customer pay for this order by card (only with card payments on). */
  payToken?: string;
}

/**
 * Saves the order and returns its number. With `forPayment`, uses
 * place_order_for_payment() (supabase/payments.sql) to get a pay token too.
 * Throws on any failure (network, timeout, rejected input).
 */
export async function placeOrder(b: Backend, payload: OrderPayload, forPayment = false, timeoutMs = 10000): Promise<PlacedOrder> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${b.supabaseUrl}/rest/v1/rpc/${forPayment ? 'place_order_for_payment' : 'place_order'}`, {
      method: 'POST',
      headers: {
        apikey: b.supabaseAnonKey,
        Authorization: `Bearer ${b.supabaseAnonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ payload }),
      signal: ctrl.signal,
    });
    // payments.sql not run yet: save the order the usual way (no card payment for it).
    if (forPayment && res.status === 404) return await placeOrder(b, payload, false, timeoutMs);
    if (!res.ok) throw new Error(`place_order ${res.status}: ${await res.text()}`);
    const out = (await res.json()) as { id?: number; payToken?: string };
    if (typeof out.id !== 'number') throw new Error('place_order: no id');
    return { id: out.id, ...(typeof out.payToken === 'string' ? { payToken: out.payToken } : {}) };
  } finally {
    clearTimeout(timer);
  }
}

const payHeaders = (b: Backend) => ({ apikey: b.supabaseAnonKey, Authorization: `Bearer ${b.supabaseAnonKey}` });

/** Opens a Thawani checkout for the order; returns the payment page to send the customer to. */
export async function startCardPayment(b: Backend, order: number, token: string): Promise<string> {
  const res = await fetch(`${b.supabaseUrl}/functions/v1/pay`, {
    method: 'POST',
    headers: { ...payHeaders(b), 'Content-Type': 'application/json' },
    body: JSON.stringify({ order, token }),
  });
  const out = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !out.url || !/^https:\/\/(uat)?checkout\.thawani\.om\//.test(out.url)) throw new Error(out.error ?? `pay ${res.status}`);
  return out.url;
}

export type PaymentStatus = 'none' | 'pending' | 'paid' | 'failed' | 'cancelled';

/** The order's payment status (the function checks with Thawani first). */
export async function paymentStatus(b: Backend, order: string, token: string): Promise<PaymentStatus> {
  const q = new URLSearchParams({ order, token });
  const res = await fetch(`${b.supabaseUrl}/functions/v1/pay?${q}`, { headers: payHeaders(b) });
  const out = (await res.json().catch(() => ({}))) as { status?: PaymentStatus; error?: string };
  if (!res.ok || !out.status) throw new Error(out.error ?? `status ${res.status}`);
  return out.status;
}
