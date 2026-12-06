/**
 * thawani-webhook — Thawani calls this when a checkout session changes.
 * Set its address in Thawani's merchant portal (Webhook URL):
 *   https://<project-ref>.supabase.co/functions/v1/thawani-webhook
 * Deploy it with --no-verify-jwt (Thawani sends no Supabase login).
 *
 * Every call is checked against THAWANI_WEBHOOK_SECRET (thawani-signature, thawani-timestamp headers).
 * The webhook only says "look again": the order is settled by asking Thawani for the session
 * itself (reconcile), so a forged or replayed message can't mark an order paid.
 *
 * Secrets: THAWANI_WEBHOOK_SECRET (set in the merchant portal) plus the ones listed in pay/index.ts.
 */
import { verifyWebhook } from '../_shared/thawani.ts';
import { orderBySession, reconcile, thawaniEnv } from '../_shared/orders.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  const env = thawaniEnv();
  const secret = Deno.env.get('THAWANI_WEBHOOK_SECRET') ?? '';
  if (!env || !secret) return new Response('not configured', { status: 500 });

  const body = await req.text();
  const ok = await verifyWebhook(body, req.headers.get('thawani-timestamp'), req.headers.get('thawani-signature'), secret);
  if (!ok) return new Response('bad signature', { status: 401 });

  let event: { event_type?: string; data?: { session_id?: string } };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response('bad body', { status: 400 });
  }
  const sessionId = event.data?.session_id;
  // payment.* events carry no session id; checkout.completed / cancelled ones do.
  if (!sessionId) return new Response('ignored', { status: 200 });

  try {
    const o = await orderBySession(sessionId);
    if (!o) return new Response('unknown session', { status: 200 });
    const status = await reconcile(env, o);
    return new Response(status, { status: 200 });
  } catch (err) {
    console.error(err);
    // Thawani retries on errors; the customer's return to the site settles it as well.
    return new Response('error', { status: 500 });
  }
});
