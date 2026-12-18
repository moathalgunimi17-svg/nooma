/**
 * Nooma — central business configuration.
 *
 * Everything a non-developer may need to change before launch lives here.
 * Values marked VERIFIED were supplied by Nooma (Instagram bio + brief).
 * Values set to `null` are unknown: the UI shows a "to be confirmed" state
 * instead of inventing an answer.
 */

export const site = {
  name: { ar: 'نُومة', en: 'Nooma' },
  domain: 'https://nooma.om', // VERIFIED (brief)

  contact: {
    // VERIFIED — use exactly as supplied.
    email: 'noomawholesale2026@gmail.com',
    instagramHandle: 'nooma.om',
    instagramUrl: 'https://www.instagram.com/nooma.om/',
    // VERIFIED — the WhatsApp link shown in the Instagram bio.
    whatsappLink: 'https://wa.me/message/44ZHUR56MI5GD1',
    // VERIFIED — international form (+968) confirmed 2026-10-28.
    phoneDisplay: '+968 96102882',
    phoneTel: '+96896102882',
    /**
     * International WhatsApp number, digits only (e.g. "968XXXXXXXX").
     * VERIFIED 2026-10-28.
     *  - null  → the order is copied to the clipboard and the verified
     *            wa.me/message link opens; the customer pastes it.
     *  - set   → wa.me/<number>?text=<order> opens with the order prefilled.
     */
    whatsappNumber: '96896102882' as string | null,
  },

  /** Statements taken from Nooma's Instagram bio — safe to show. */
  claims: {
    shipsWorldwide: true, // "نوصل لجميع دول العالم 🌍"
    basedIn: { ar: 'عُمان', en: 'Oman' },
  },

  commerce: {
    currency: 'OMR',
    /** Prices are stored in baisa-free decimal OMR (3 decimals). */
    currencyDecimals: 3,
    /**
     * Delivery — VERIFIED by Nooma 2026-10-29: a fixed fee inside Oman; outside
     * Oman the fee is agreed on WhatsApp. The same fee is set in place_order()
     * (supabase/setup.sql) — change both together.
     */
    delivery: { omanFee: 2 },
    /** Optional gift note the customer can add to the WhatsApp order. */
    giftNote: true,
    maxQtyPerLine: 10,
  },

  /**
   * Announcement bar. Keep to verified statements only.
   * Set enabled:false to hide it.
   */
  announcement: {
    enabled: false,
    ar: 'نوصل لجميع دول العالم — والطلب سهل عبر الواتساب',
    en: 'We deliver worldwide — ordering is easy on WhatsApp',
  },

  /**
   * Nooma's admin database (Supabase). null → no database: orders go to
   * WhatsApp only and are not recorded in the admin.
   * Both values are PUBLIC by design (the "anon"/publishable key) — every table
   * is protected by row-level security in supabase/setup.sql. Never put the
   * service-role key or any other secret here.
   */
  backend: {
    supabaseUrl: 'https://bdubfxmxncvrgqzxyvkx.supabase.co',
    supabaseAnonKey:
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJkdWJmeG14bmN2cmdxenh5dmt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyMDI5MjksImV4cCI6MjEwODc3ODkyOX0.EwUXEBMWCnza9rtBVNP95lpWhry1xmtlKuqDfNj1AFY',
  } as null | { supabaseUrl: string; supabaseAnonKey: string },

  /**
   * Card payments with Thawani (orders inside Oman). Turn on only after
   * supabase/payments.sql has run and the `pay` function is deployed with its
   * secrets — see README "Card payments". Off → orders go to WhatsApp as before.
   */
  // Off from 2026-12-18 until Thawani approves Nooma and the LIVE keys + webhook are set
  // (the secrets still point at the UAT test checkout).
  payments: { card: false },

  /**
   * Where the shop's products come from:
   *  - 'file'  → src/data/products.ts (current). The admin keeps orders only.
   *  - 'admin' → the admin's Products tab (read from the database at build time).
   */
  catalogSource: 'file' as 'file' | 'admin',

  /**
   * True while the catalogue in src/data/catalog.ts is sample data.
   * Shows a visible "sample" notice on products and prices.
   * Set to false ONLY after real products, prices and sizes are in place.
   */
  sampleCatalog: false,
} as const;

export type Locale = 'ar' | 'en';
export const locales: Locale[] = ['ar', 'en'];
export const defaultLocale: Locale = 'ar';
