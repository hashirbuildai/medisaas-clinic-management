# MediSaaS — Clinic Management

Complete multi-page clinic management SaaS built for Pakistani clinics with React, Vite, Tailwind CSS, and a real **Cloudflare Pages Functions + D1 SQL + KV Sessions** backend (no Firebase or Supabase required).

When the `/api` backend is not reachable (for example, during local static preview), the app automatically falls back to browser `localStorage` demo data and shows an **Offline demo mode** indicator.

---

## Demo Accounts (Password: `demo123`)

| Role | Email | Access |
| --- | --- | --- |
| **Admin** | `admin@medisaas.demo` | Full clinic control, staff, settings, billing, reports |
| **Doctor** | `doctor@medisaas.demo` | Personal queue focus, patients, prescriptions, vitals, reports |
| **Receptionist** | `reception@medisaas.demo` | Dashboard, patients, appointments, doctors, billing |

---

## Deploy to Cloudflare Pages (D1 + KV)

No R2 activation or credit card is required. Patient documents are stored as binary `ArrayBuffer` values in Cloudflare KV (`FILES_KV`, namespace `medisaas-files`) with metadata in D1 (`files`). Cloudflare R2 (`FILES`) remains supported as an optional future upgrade if you ever activate R2.

Make sure you have Wrangler installed (`npm install -g wrangler` or use `npx wrangler`) and are logged in (`npx wrangler login`).

### 1. Configured Cloudflare Resources (`wrangler.toml`)

`wrangler.toml` is already wired to these bindings and IDs:

```toml
name = "medisaas-clinic"
compatibility_date = "2024-11-01"
pages_build_output_dir = "dist"

[[d1_databases]]
binding = "DB"
database_name = "medisaas-db"
database_id = "2c53f3fb-fc0a-4776-b469-38d0f18ce47f"

[[kv_namespaces]]
binding = "SESSIONS"
id = "2d9d9903be8d4d218dabca2a4c587a7e"

[[kv_namespaces]]
binding = "FILES_KV"
id = "5c8b3a57a1374176835d7c16e627f99f"

# Optional R2 upgrade (only uncomment after activating R2 on your Cloudflare account)
# [[r2_buckets]]
# binding = "FILES"
# bucket_name = "medisaas-files"
```

*(If deploying to a different Cloudflare account, create your own resources with `npx wrangler d1 create medisaas-db`, `npx wrangler kv namespace create SESSIONS`, and `npx wrangler kv namespace create FILES_KV`, then replace the IDs above.)*

### 2. Run `schema.sql` on D1

Apply the tables (including `files`), indexes, and seeded demo clinic/users/sample document records remotely:

```bash
npx wrangler d1 execute medisaas-db --remote --file=./schema.sql
```

*(Optional local testing: `npx wrangler d1 execute medisaas-db --local --file=./schema.sql`)*

### 3. Connect GitHub Repo to Cloudflare Pages

1. Push this repository to GitHub.
2. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Select your GitHub repository and configure:
   - **Framework preset**: Vite
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Click **Save and Deploy**.
5. After the first deploy, confirm under **Settings → Bindings** that:
   - D1 Database binding **`DB`** is mapped to `medisaas-db`
   - KV Namespace binding **`SESSIONS`** is mapped to your `SESSIONS` namespace
   - KV Namespace binding **`FILES_KV`** is mapped to `medisaas-files`
6. Trigger a redeploy if you added bindings in the dashboard.

### Optional Upgrade: Cloudflare R2

When your app outgrows KV storage limits and you activate R2 on Cloudflare:
1. Run `npx wrangler r2 bucket create medisaas-files`.
2. Uncomment the `[[r2_buckets]]` block in `wrangler.toml` (binding `FILES`, bucket `medisaas-files`) and bind **`FILES`** in **Settings → Bindings**.
3. Existing `kv:`-prefixed files continue to download and delete cleanly from `FILES_KV`.

### Offline Demo File Storage

When running without the Cloudflare `/api` backend (such as local static preview), uploaded patient documents are stored in browser **IndexedDB** with metadata in `localStorage` so upload, preview, download, and delete keep working offline. Patient `MR-2401` (Muhammad Bilal Ahmed) includes 3 seeded demo documents labelled **Demo data**.

---

## Backend API Endpoints (`functions/api/`)

All endpoints enforce `httpOnly` cookie session auth (stored in KV), parameterized D1 SQL queries, server-side role checks, and `clinic_id` multi-tenant isolation.

- `POST /api/auth/signup` — Create clinic, admin user (PBKDF2 hashed), default settings, and session
- `POST /api/auth/login` — Verify PBKDF2 password hash and issue `httpOnly` session cookie
- `POST /api/auth/logout` — Delete KV session and clear cookie
- `GET /api/auth/me` — Return active authenticated user
- `GET / POST /api/patients` & `GET / PUT / DELETE /api/patients/:id`
- `GET / POST /api/doctors` & `PATCH / DELETE /api/doctors/:id`
- `GET / POST /api/appointments` & `PATCH / DELETE /api/appointments/:id` (auto token numbering per doctor per day)
- `GET / POST /api/prescriptions`
- `GET / POST /api/vitals`
- `GET / POST /api/bills` & `PATCH / DELETE /api/bills/:id` (with clinic tax % calculation)
- `GET / POST /api/staff` & `PATCH / DELETE /api/staff/:id` (Admin only)
- `GET / PUT /api/settings` (PUT is Admin only; supports validated clinic logo image data URL)
- `GET /api/files?patient_id=` — List patient document metadata for the active clinic
- `POST /api/files` — Multipart upload (PDF/JPG/PNG/WebP, max 10 MB) to KV `FILES_KV` (or optional R2 `FILES`) + D1 metadata insert
- `GET /api/files/:id/download` — Stream private document from KV `FILES_KV` (or optional R2 `FILES`, `?inline=1` for preview) with `X-Content-Type-Options: nosniff`
- `DELETE /api/files/:id` — Delete document from KV `FILES_KV` / R2 `FILES` + D1 (Admin & Doctor only)
- `GET /api/reports/summary` (Admin & Doctor only)
