import { describe, expect, it } from 'vitest';
import {
  checkoutProducts, nextPaymentState, orderTotalBaisa, payBlocker, sameHex, toBaisa, verifyWebhook, webhookSignature,
  type OrderRow,
} from '../supabase/functions/_shared/thawani';

const order = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: 1001,
  created_at: new Date().toISOString(),
  status: 'new',
  locale: 'ar',
  customer_name: 'Test',
  customer_phone: '91234567',
  customer_email: null,
  items: [
    { code: 'PJ009', nameAr: 'خطوط أزرق رمادي', nameEn: 'Blue-grey stripes', sizeId: '110', qty: 2, unitPrice: '4.200' },
    { code: 'PJ001', nameAr: 'غيوم', nameEn: 'Clouds', sizeId: '90', qty: 1, unitPrice: 3.85 },
  ],
  subtotal: '12.250',
  sample: false,
  delivery_zone: 'oman',
  delivery_fee: '2.000',
  pay_token: '00000000-0000-4000-8000-000000000000',
  payment_status: 'none',
  payment_session: null,
  ...over,
});

describe('amounts', () => {
  it('converts OMR to whole baisa without float drift', () => {
    expect(toBaisa('4.200')).toBe(4200);
    expect(toBaisa(3.85)).toBe(3850);
    expect(toBaisa(0.1 + 0.2)).toBe(300);
    expect(toBaisa(null)).toBe(0);
  });
  it('totals lines plus delivery, and the checkout lines add up to it', () => {
    const o = order();
    expect(orderTotalBaisa(o)).toBe(4200 * 2 + 3850 + 2000);
    const lines = checkoutProducts(o);
    expect(lines.reduce((n, l) => n + l.unit_amount * l.quantity, 0)).toBe(orderTotalBaisa(o));
    expect(lines.at(-1)).toEqual({ name: 'التوصيل داخل عُمان', quantity: 1, unit_amount: 2000 });
    expect(lines.every((l) => [...l.name].length <= 40)).toBe(true);
  });
  it('names lines in the order language', () => {
    expect(checkoutProducts(order({ locale: 'en' }))[0]!.name).toBe('PJ009 · Blue-grey stripes · 110');
  });
});

describe('who can pay', () => {
  it('allows a fresh order inside Oman', () => expect(payBlocker(order())).toBeNull());
  it('blocks abroad, paid, cancelled and old orders', () => {
    expect(payBlocker(order({ delivery_zone: 'abroad', delivery_fee: null }))).toBe('not_oman');
    expect(payBlocker(order({ payment_status: 'paid' }))).toBe('already_paid');
    expect(payBlocker(order({ status: 'cancelled' }))).toBe('cancelled');
    expect(payBlocker(order({ created_at: new Date(Date.now() - 49 * 3600_000).toISOString() }))).toBe('too_old');
  });
});

describe('session result', () => {
  it('is paid only when Thawani says paid', () => {
    const o = order();
    const total = orderTotalBaisa(o);
    expect(nextPaymentState(o, { payment_status: 'paid', total_amount: total })).toBe('paid');
    expect(nextPaymentState(o, { payment_status: 'paid', total_amount: total - 1 })).toBe('mismatch');
    expect(nextPaymentState(o, { payment_status: 'unpaid', total_amount: total })).toBe('pending');
    expect(nextPaymentState(o, { payment_status: 'cancelled', total_amount: total })).toBe('cancelled');
  });
});

describe('webhook signature', () => {
  const secret = 'whsec_test';
  const body = '{"event_type":"checkout.completed","data":{"session_id":"checkout_x"}}';
  const now = 1_765_000_000_000;
  const ts = String(now / 1000);

  it('matches HMAC-SHA256 of body-timestamp', async () => {
    const { createHmac } = await import('node:crypto');
    const expected = createHmac('sha256', secret).update(`${body}-${ts}`).digest('hex');
    expect(await webhookSignature(body, ts, secret)).toBe(expected);
  });
  it('accepts a good signature and rejects tampering, wrong secret and stale timestamps', async () => {
    const sig = await webhookSignature(body, ts, secret);
    expect(await verifyWebhook(body, ts, sig, secret, now)).toBe(true);
    expect(await verifyWebhook(body, ts, sig.toUpperCase(), secret, now)).toBe(true);
    expect(await verifyWebhook(body.replace('checkout_x', 'checkout_y'), ts, sig, secret, now)).toBe(false);
    expect(await verifyWebhook(body, ts, sig, 'other', now)).toBe(false);
    expect(await verifyWebhook(body, ts, sig, secret, now + 20 * 60_000)).toBe(false);
    expect(await verifyWebhook(body, null, sig, secret, now)).toBe(false);
    expect(await verifyWebhook(body, ts, sig, '', now)).toBe(false);
  });
  it('compares hex in constant time', () => {
    expect(sameHex('abc', 'ABC')).toBe(true);
    expect(sameHex('abc', 'abd')).toBe(false);
    expect(sameHex('abc', 'abcd')).toBe(false);
  });
});
