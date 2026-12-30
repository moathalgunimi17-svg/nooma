import type { Locale } from '~/config/site';

const formatters = new Map<string, Intl.NumberFormat>();

/**
 * Formats an OMR amount. Arabic uses Western digits (as Omani shops do) with
 * the Arabic currency symbol; English uses "OMR 12.500".
 */
export function formatPrice(amount: number, locale: Locale, currency = 'OMR'): string {
  const key = `${locale}:${currency}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale === 'ar' ? 'ar-OM-u-nu-latn' : 'en-OM', {
      style: 'currency',
      currency,
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
    formatters.set(key, f);
  }
  return f.format(amount);
}

/** Left-to-right mark: keeps "+968 9610 2882", "#1001" in order after Arabic words. Invisible. */
export const LRM = '\u200E';

/**
 * Suffix of the string to use for a count: '1', '2' (Arabic dual), 'Many' (Arabic 11–99, 100+)
 * or '' (Arabic 3–10, English plural). E.g. cart.items + 'Many' → "12 قطعة".
 */
export function pluralSuffix(locale: Locale, n: number): '' | '1' | '2' | 'Many' {
  if (n === 1) return '1';
  if (locale !== 'ar') return '';
  if (n === 2) return '2';
  const r = n % 100;
  return n > 10 && !(r >= 3 && r <= 10) ? 'Many' : '';
}

/** Rounds to 3 decimals without floating-point drift (OMR has 1000 baisa). */
export function roundOmr(n: number): number {
  return Math.round(n * 1000) / 1000;
}
