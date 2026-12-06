/**
 * Order reads and payment updates for the payment functions, through Supabase's REST API
 * with the service role key (provided to Edge Functions by Supabase; never sent to a browser).
 */
import { getSession, nextPaymentState, toBaisa, type OrderRow, type ThawaniEnv } from './thawani.ts';

const rest = (path: string, init: RequestInit = {}) => {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  return fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  });
};

const COLUMNS = 'id,created_at,status,locale,customer_name,customer_phone,customer_email,items,subtotal,sample,delivery_zone,delivery_fee,pay_token,payment_status,payment_session';

async function one(query: string): Promise<OrderRow | null> {
  const res = await rest(`orders?select=${COLUMNS}&${query}&limit=1`);
  if (!res.ok) throw new Error(`orders read ${res.status}: ${await res.text()}`);
  return ((await res.json()) as OrderRow[])[0] ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The order only when the id and the customer's pay token both match. */
export function orderByToken(id: unknown, token: unknown): Promise<OrderRow | null> {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1 || typeof token !== 'string' || !UUID.test(token)) return Promise.resolve(null);
  return one(`id=eq.${n}&pay_token=eq.${token}`);
}

export const orderBySession = (sessionId: string) => one(`payment_session=eq.${encodeURIComponent(sessionId)}`);

export async function patchOrder(id: number, patch: Record<string, unknown>): Promise<void> {
  const res = await rest(`orders?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { Prefer: 'return=minimal' } });
  if (!res.ok) throw new Error(`orders update ${res.status}: ${await res.text()}`);
}

export function thawaniEnv(): ThawaniEnv | null {
  const base = (Deno.env.get('THAWANI_BASE') ?? '').replace(/\/+$/, '');
  const secretKey = Deno.env.get('THAWANI_SECRET_KEY') ?? '';
  const publishableKey = Deno.env.get('THAWANI_PUBLISHABLE_KEY') ?? '';
  if (!/^https:\/\/(uat)?checkout\.thawani\.om$/.test(base) || !secretKey || !publishableKey) return null;
  return { base, secretKey, publishableKey };
}

/**
 * Asks Thawani about the order's current session and records the result.
 * Thawani is the only source of truth: a return to the site or a webhook never
 * marks an order paid on its own say-so.
 */
export async function reconcile(env: ThawaniEnv, o: OrderRow): Promise<OrderRow['payment_status']> {
  if (o.payment_status === 'paid' || !o.payment_session) return o.payment_status;
  const s = await getSession(env, o.payment_session);
  const state = nextPaymentState(o, s);
  if (state === 'pending') return o.payment_status;
  if (state === 'cancelled') {
    await patchOrder(o.id, { payment_status: 'cancelled' });
    return 'cancelled';
  }
  // Money was taken: record it as paid with the amount Thawani reports. A mismatch is
  // shown in the admin (paid amount next to the order total) rather than hidden.
  if (state === 'mismatch') console.warn(`order ${o.id}: paid ${s.total_amount} baisa, expected a different total`);
  await patchOrder(o.id, {
    payment_status: 'paid',
    paid_amount: s.total_amount / 1000,
    paid_at: new Date().toISOString(),
    payment_invoice: s.invoice ?? null,
  });
  return 'paid';
}

export { toBaisa };
