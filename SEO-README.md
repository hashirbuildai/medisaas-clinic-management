# MediSaaS SEO

Current live URL: https://medisaas-clinic.pages.dev/
Future domain: https://devwithhash.site

## Done (2026-12-25)
- Title, meta description, keywords, author, robots/googlebot, canonical, hreflang en-PK, theme-color, geo PK
- Open Graph + Twitter summary_large_image (demo video thumbnail)
- JSON-LD @graph: Organization, WebSite, WebPage, SoftwareApplication (PKR offers 2999-15000), LocalBusiness (areaServed Pakistan, no invented address), FAQPage, VideoObject, BreadcrumbList
- public/robots.txt (disallow /api/, /tour), public/sitemap.xml, public/favicon.svg, public/site.webmanifest, public/_headers (cache + security)
- Google Search Console verification meta + public/googlecaa7c7e1d1696e6a.html (do not remove)
- src/seo.ts: per-route title/description/canonical, software routes noindex, image alt + lazy/async + dimensions, external rel noopener, keyword internal-link footer on sales routes
- noscript SEO content in index.html

## When devwithhash.site is live
1. Attach domain to Cloudflare Pages project medisaas-clinic.
2. Replace `medisaas-clinic.pages.dev` with `devwithhash.site` in: index.html, public/robots.txt, public/sitemap.xml, src/seo.ts.
3. Redeploy, verify https://devwithhash.site/robots.txt and /sitemap.xml.
4. Google Search Console: add Domain property devwithhash.site, verify via Cloudflare DNS TXT, submit sitemap https://devwithhash.site/sitemap.xml, request indexing for home.
5. Keep pages.dev redirecting / canonical pointing to devwithhash.site.

## Search Console (current)
Property: https://medisaas-clinic.pages.dev/ (URL-prefix, hashirbuildai account). Submit sitemap.xml, request indexing.
