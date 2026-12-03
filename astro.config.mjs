// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL / BASE_PATH let the same build deploy to nooma.om or to a
// GitHub Pages preview (e.g. BASE_PATH=/nooma/) without code changes.
// On Vercel: production uses the project's production domain (nooma.om once it is attached,
// until then *.vercel.app, which stays out of search results); preview deploys use their own URL.
const vercelHost = process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL_URL;
const site = process.env.SITE_URL ?? (vercelHost ? `https://${vercelHost}` : 'https://nooma.om');
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  // Astro 7 defaults to JSX-style whitespace (drops the space between inline tags); keep the HTML behaviour.
  compressHTML: true,
  build: { format: 'directory' },
  i18n: {
    defaultLocale: 'ar',
    locales: ['ar', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      i18n: { defaultLocale: 'ar', locales: { ar: 'ar-OM', en: 'en' } },
      filter: (page) => !page.includes('/cart/') && !page.includes('/admin/'),
    }),
  ],
  // Photos uploaded from the admin live in Supabase Storage; they are optimised at build time like local ones.
  image: { responsiveStyles: false, remotePatterns: [{ protocol: 'https', hostname: '**.supabase.co' }] },
  devToolbar: { enabled: false },
});
