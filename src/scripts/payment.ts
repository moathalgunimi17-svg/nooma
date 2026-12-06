/**
 * /payment/ — the customer's return from Thawani. Reads ?order=&token= (and
 * &cancelled=1 from the cancel link), asks the `pay` function for the real
 * status, waits a little while Thawani confirms, and empties the bag once paid.
 */
import { paymentStatus, startCardPayment, type PaymentStatus } from '~/lib/orders-api';
import { config, s } from './env';
import { cart } from './store';
import { toast } from './ui';

type View = 'checking' | 'paid' | 'pending' | 'cancelled' | 'error';

const root = document.querySelector<HTMLElement>('[data-pay-result]');
const q = new URLSearchParams(location.search);
const order = q.get('order') ?? '';
const token = q.get('token') ?? '';
const cancelled = q.get('cancelled') === '1';

function show(view: View) {
  if (!root) return;
  root.querySelectorAll<HTMLElement>('[data-pay-state]').forEach((el) => {
    el.hidden = el.dataset.payState !== view;
    const p = el.querySelector<HTMLElement>('[data-pay-text]');
    if (p && /^\d+$/.test(order)) p.textContent = (p.dataset.payText ?? '').replaceAll('{n}', order);
  });
  root.querySelector<HTMLElement>('[data-pay-retry]')!.hidden = view !== 'cancelled';
  root.querySelector<HTMLElement>('[data-pay-wa]')!.hidden = view === 'paid' || view === 'checking';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function check() {
  if (!config.backend || !/^\d+$/.test(order) || !token) return show('error');
  let status: PaymentStatus | null = null;
  // Thawani usually confirms within seconds of the redirect; give it up to ~15 s.
  for (let i = 0; i < 6; i++) {
    try {
      status = await paymentStatus(config.backend, order, token);
    } catch (err) {
      console.warn(err);
      status = null;
    }
    if (status === 'paid' || status === 'cancelled' || (cancelled && status !== null)) break;
    await sleep(2500);
  }
  if (status === 'paid') {
    cart.clear();
    return show('paid');
  }
  if (status === 'cancelled' || (cancelled && (status === 'pending' || status === 'none' || status === 'failed'))) return show('cancelled');
  if (status === null) return show('error');
  show('pending');
}

const retry = root?.querySelector<HTMLButtonElement>('[data-pay-retry]');
if (retry) {
  retry.onclick = async () => {
    if (!config.backend || retry.getAttribute('aria-busy') === 'true') return;
    retry.setAttribute('aria-busy', 'true');
    try {
      window.location.href = await startCardPayment(config.backend, Number(order), token);
    } catch (err) {
      console.warn(err);
      retry.removeAttribute('aria-busy');
      toast(s('order.payFail'), undefined, 'info');
    }
  };
}

if (root) void check();
