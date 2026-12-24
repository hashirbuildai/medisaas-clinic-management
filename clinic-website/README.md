# Standalone Clinic Website Template (Cloudflare Pages)

Deploy a dedicated custom-domain website for any **MediSaaS Pro** clinic. This lightweight app has no database or login of its own—it loads live clinic details, doctor schedules, online token booking, and live queue status from your main MediSaaS API.

## 1. Environment Variables

Set these in Cloudflare Pages (**Settings → Environment variables**) or edit `wrangler.toml`:

- `VITE_CLINIC_SLUG` — The clinic slug from MediSaaS Settings / Platform Admin (e.g. `shifa-care`)
- `VITE_API_BASE_URL` — Your main MediSaaS deployment URL (default: `https://medisaas-clinic.pages.dev`)

## 2. Deploy to Cloudflare Pages

1. Push this `clinic-website/` folder to its own Git repository (or select **Root directory**: `clinic-website` in Cloudflare Pages).
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Add `VITE_CLINIC_SLUG` and `VITE_API_BASE_URL` under **Environment variables**.
4. Click **Save and Deploy**.

## 3. Connect a Custom Domain (DNS Setup)

1. Open your Cloudflare Pages project → **Custom domains → Set up a custom domain**.
2. Enter the clinic domain (for example `shifacare.pk` or `book.shifacare.pk`).
3. Add the DNS record Cloudflare shows at your registrar / DNS provider:
   - **For a subdomain (`book.shifacare.pk`)**: `CNAME` record `book` → `<your-project>.pages.dev` (Proxied / DNS-only).
   - **For a root domain (`shifacare.pk`)**: Use Cloudflare DNS nameservers or add the `CNAME` / `ALIAS` flattening record provided in the wizard.
   - If Cloudflare requests domain ownership verification, add the provided `TXT` record.
4. Once SSL turns **Active**, paste the custom domain into **MediSaaS → Settings → Public Clinic Website** (or Platform Admin → Edit Clinic) for reference.

## 4. API Endpoints Consumed

All calls are CORS-enabled, rate-limited, and strictly privacy-safe (no patient names, CNIC, or medical records are ever exposed):

- `GET /api/public/clinic/:slug`
- `GET /api/public/clinic/:slug/slots?doctor_id=&date=`
- `POST /api/public/clinic/:slug/book`
- `GET /api/public/clinic/:slug/token-status?phone=&token=`
