/**
 * Thawani checkout helpers shared by the `pay` and `thawani-webhook` functions.
 * Pure Web APIs only (fetch, Web Crypto), so the unit tests run them in Node too.
 *
 * Thawani amounts are integers in baisa (1 OMR = 1000 baisa).
 * Docs: https://docs.thawani.om (Create Session, Retrieve Session, Webhook verification).
 */

export interface OrderRow {
  id: number;
  created_at: string;
  status: string;
  locale: 'ar' | 'en';
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  items: { code?: string; nameAr: string; nameEn: string; sizeId: string; qty: number; unitPrice: number | string }[];
  subtotal: number | string;
  sample: boolean;
  delivery_zone: 'oman' | 'abroad' | null;
  delivery_fee: number | string | null;
  pay_token: string;
  payment_status: 'none' | 'pending' | 'paid' | 'failed' | 'cancelled';
  payment_session: string | null;
}

export interface ThawaniProduct {
  name: string;
  quantity: number;
  unit_amount: number;
}

export const toBaisa = (omr: number | string | null | undefined): number => Math.round(Number(omr ?? 0) * 1000);

/** What the customer owes for this order, in baisa: the saved line prices plus the delivery fee. */
export function orderTotalBaisa(o: Pick<OrderRow, 'items' | 'delivery_fee'>): number {
  return o.items.reduce((sum, i) => sum + toBaisa(i.unitPrice) * i.qty, 0) + toBaisa(o.delivery_fee);
}

/** Checkout lines for Thawani (names are capped at 40 characters). */
export function checkoutProducts(o: Pick<OrderRow, 'items' | 'delivery_fee' | 'locale'>): ThawaniProduct[] {
  const lines: ThawaniProduct[] = o.items.map((i) => {
    const name = o.locale === 'en' ? i.nameEn : i.nameAr;
    const label = [i.code, name, i.sizeId].filter(Boolean).join(' · ');
    return { name: [...label].slice(0, 40).join(''), quantity: i.qty, unit_amount: toBaisa(i.unitPrice) };
  });
  const fee = toBaisa(o.delivery_fee);
  if (fee > 0) lines.push({ name: o.locale === 'en' ? 'Delivery inside Oman' : 'التوصيل داخل عُمان', quantity: 1, unit_amount: fee });
  return lines;
}

/** Why this order can't be paid by card right now, or null when it can. */
export function payBlocker(o: OrderRow, now = Date.now()): string | null {
  if (o.payment_status === 'paid') return 'already_paid';
  if (o.status === 'cancelled') return 'cancelled';
  if (o.delivery_zone !== 'oman') return 'not_oman';
  if (now - Date.parse(o.created_at) > 48 * 3600_000) return 'too_old';
  if (!o.items.length || orderTotalBaisa(o) < 100) return 'empty';
  return null;
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** HMAC-SHA256(body + '-' + timestamp, webhook secret) as lowercase hex, per Thawani's webhook docs. */
export async function webhookSignature(body: string, timestamp: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(`${body}-${timestamp}`)));
}

/** Constant-time comparison of two hex strings. */
export function sameHex(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/** Checks a webhook's signature and that its timestamp (seconds) is within 15 minutes of now. */
export async function verifyWebhook(
  body: string,
  timestamp: string | null,
  signature: string | null,
  secret: string,
  now = Date.now(),
): Promise<boolean> {
  if (!timestamp || !signature || !secret || !/^\d{9,11}$/.test(timestamp)) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 15 * 60) return false;
  return sameHex(await webhookSignature(body, timestamp, secret), signature);
}

export interface ThawaniEnv {
  /** https://uatcheckout.thawani.om (testing) or https://checkout.thawani.om (live) */
  base: string;
  secretKey: string;
  publishableKey: string;
}

export interface ThawaniSession {
  session_id: string;
  client_reference_id: string;
  payment_status: 'unpaid' | 'paid' | 'cancelled';
  total_amount: number;
  invoice?: string;
  metadata?: Record<string, unknown>;
}

async function thawani<T>(env: ThawaniEnv, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env.base}/api/v1${path}`, {
    ...init,
    headers: { 'thawani-api-key': env.secretKey, 'Content-Type': 'application/json', Accept: 'application/json', ...init.headers },
  });
  const out = (await res.json().catch(() => ({}))) as { success?: boolean; description?: string; data?: T };
  if (!res.ok || !out.success || !out.data) throw new Error(`thawani ${path} ${res.status}: ${out.description ?? 'no data'}`);
  return out.data;
}

export const createSession = (env: ThawaniEnv, body: Record<string, unknown>) =>
  thawani<ThawaniSession>(env, '/checkout/session', { method: 'POST', body: JSON.stringify(body) });

export const getSession = (env: ThawaniEnv, sessionId: string) =>
  thawani<ThawaniSession>(env, `/checkout/session/${encodeURIComponent(sessionId)}`);

export const payPageUrl = (env: ThawaniEnv, sessionId: string) =>
  `${env.base}/pay/${encodeURIComponent(sessionId)}?key=${encodeURIComponent(env.publishableKey)}`;

/** The order's payment state after asking Thawani about its current session. */
export function nextPaymentState(
  o: Pick<OrderRow, 'items' | 'delivery_fee'>,
  s: Pick<ThawaniSession, 'payment_status' | 'total_amount'>,
): 'paid' | 'pending' | 'cancelled' | 'mismatch' {
  if (s.payment_status === 'paid') return s.total_amount === orderTotalBaisa(o) ? 'paid' : 'mismatch';
  if (s.payment_status === 'cancelled') return 'cancelled';
  return 'pending';
}
