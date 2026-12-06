/**
 * pay — card payment for a saved order, through Thawani Checkout.
 *   POST { order, token }  → { url }    opens a Thawani checkout session and returns its payment page
 *   GET  ?order=&token=    → { status } the order's payment status, after asking Thawani (used by /payment/)
 *
 * The order number and its random pay token come from place_order_for_payment() (supabase/payments.sql),
 * so only the customer who placed an order can pay for it or see its payment status.
 * The amount is always totalled from the database, never taken from the browser.
 *
 * Secrets (Supabase → Edge Functions → Secrets):
 *   THAWANI_BASE             https://uatcheckout.thawani.om while testing, https://checkout.thawani.om when live
 *   THAWANI_SECRET_KEY       from Thawani's merchant portal (testing: the UAT key in Thawani's docs)
 *   THAWANI_PUBLISHABLE_KEY  from Thawani's merchant portal
 *   SITE_URL                 the shop's address, e.g. https://nooma-epw.pages.dev (later https://nooma.om)
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
 */
import { checkoutProducts, createSession, payBlocker, payPageUrl } from '../_shared/thawani.ts';
import { orderByToken, patchOrder, reconcile, thawaniEnv } from '../_shared/orders.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const env = thawaniEnv();
  const site = (Deno.env.get('SITE_URL') ?? '').replace(/\/+$/, '');
  if (!env || !/^https:\/\//.test(site)) return json({ error: 'not_configured' }, 500);

  try {
    if (req.method === 'GET') {
      const q = new URL(req.url).searchParams;
      const o = await orderByToken(q.get('order'), q.get('token'));
      if (!o) return json({ error: 'not_found' }, 404);
      return json({ id: o.id, status: await reconcile(env, o) });
    }
    if (req.method !== 'POST') return json({ error: 'method' }, 405);

    const body = (await req.json().catch(() => ({}))) as { order?: unknown; token?: unknown };
    const o = await orderByToken(body.order, body.token);
    if (!o) return json({ error: 'not_found' }, 404);
    // A customer who comes back to pay again: settle the earlier session first.
    if (o.payment_session && (await reconcile(env, o)) === 'paid') return json({ error: 'already_paid' }, 409);
    const blocked = payBlocker(o);
    if (blocked) return json({ error: blocked }, 409);

    const page = `${site}${o.locale === 'en' ? '/en' : ''}/payment/?order=${o.id}&token=${o.pay_token}`;
    const session = await createSession(env, {
      client_reference_id: `nooma-${o.id}-${Date.now()}`,
      mode: 'payment',
      products: checkoutProducts(o),
      success_url: page,
      cancel_url: `${page}&cancelled=1`,
      expire_in_minutes: 60,
      metadata: {
        'Customer name': o.customer_name,
        'Customer phone': o.customer_phone,
        ...(o.customer_email ? { 'Customer email': o.customer_email } : {}),
        'Order id': String(o.id),
      },
    });
    await patchOrder(o.id, { payment_session: session.session_id, payment_status: 'pending' });
    return json({ url: payPageUrl(env, session.session_id) });
  } catch (err) {
    console.error(err);
    return json({ error: 'thawani' }, 502);
  }
});
