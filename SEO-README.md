# MediSaaS SEO

Live domain: https://devwithhash.site/

## Done (2026-12-25)
- Clean History API routes (`/`, `/pricing`, `/checkout`, `/admin`, `/clinic/:slug`, `/software/:slug/...`) with Cloudflare Pages SPA fallback in `public/_redirects`
- Title, meta description, keywords, author, robots/googlebot, canonical, hreflang en-PK, theme-color, geo PK
- Open Graph + Twitter summary_large_image (demo video thumbnail)
- JSON-LD `@graph`: Organization, WebSite, WebPage, SoftwareApplication (PKR offers 2999–15000: Starter Rs 2,999, Growth Rs 6,999, Pro Rs 15,000), LocalBusiness (areaServed Pakistan, no invented address), FAQPage, VideoObject, BreadcrumbList
- `public/robots.txt` (disallow `/api/`, `/tour`, `/admin`, `/software/`), `public/sitemap.xml` (`/`, `/pricing`, `/checkout`), `public/favicon.svg`, `public/og-image.svg`, `public/site.webmanifest`, `public/_headers` (cache + security)
- Google Search Console verification meta + `public/googlecaa7c7e1d1696e6a.html` (do not remove)
- `src/seo.ts`: `DEMO_CLINIC_URL`, `YOUTUBE_DEMO_URL`, `useRouteSeo`, per-route title/description/canonical, software/admin routes `noindex`, image alt + lazy/async + dimensions, external `rel="noopener noreferrer"`, keyword internal-link footer on sales routes
- `noscript` SEO content in `index.html`

## Search Console
- Domain property: `devwithhash.site` (verified via Cloudflare DNS TXT + `public/googlecaa7c7e1d1696e6a.html`).
- Submit sitemap: `https://devwithhash.site/sitemap.xml`.
- Request indexing for `/` and `/pricing`.
