import type { ClientProduct } from '~/data/types';
import type { Locale } from '~/config/site';
import { pluralSuffix } from '~/lib/format';

export interface ClientConfig {
  locale: Locale;
  whatsappLink: string;
  whatsappNumber: string | null;
  backend: { supabaseUrl: string; supabaseAnonKey: string } | null;
  /** Card payment with Thawani is offered for orders inside Oman. */
  cardPayments: boolean;
  /** The page Thawani returns the customer to. */
  paymentUrl: string;
  maxQty: number;
  /** Delivery fee inside Oman (OMR). */
  omanFee: number;
  sample: boolean;
  productBase: string;
  cartUrl: string;
  strings: Record<string, string>;
}

function readJson<T>(id: string, fallback: T): T {
  const el = document.getElementById(id);
  if (!el?.textContent) return fallback;
  try {
    return JSON.parse(el.textContent) as T;
  } catch {
    return fallback;
  }
}

export const config = readJson<ClientConfig>('nooma-config', {
  locale: 'ar',
  whatsappLink: '',
  whatsappNumber: null,
  backend: null,
  cardPayments: false,
  paymentUrl: '/payment/',
  maxQty: 10,
  omanFee: 2,
  sample: true,
  productBase: '/products/',
  cartUrl: '/cart/',
  strings: {},
});
export const catalog = readJson<ClientProduct[]>('nooma-catalog', []);
export const productById = new Map(catalog.map((p) => [p.id, p]));

export function s(key: string, vars?: Record<string, string | number>): string {
  let out = config.strings[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

/** A string that contains a count, in the right plural form: sn('cart.items', 12) → "12 قطعة". */
export const sn = (key: string, n: number): string => s(key + pluralSuffix(config.locale, n), { n });

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
