# MediSaaS — Clinic Management

Complete multi-page clinic management SaaS built for Pakistani clinics with React, Vite, Tailwind CSS, and a real **Cloudflare Pages Functions + D1 SQL + KV Sessions** backend (no Firebase or Supabase required).

When the `/api` backend is not reachable (for example, during local static preview), the app automatically falls back to browser `localStorage` demo data and shows an **Offline demo mode** indicator.

---

## Demo Accounts (Preview & Seeded D1)

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Platform Admin** | `platform@medisaas.demo` | `demo123` | Sales console at `#/platform-admin` (approve requests, manage clinics) |
| **Super Admin** | `super@medisaas.demo` | `demo123` | Clinic owner (`must_change_password = false` for demo ease) |
| **First-Login Demo** | `first@medisaas.demo` | `temp123` | Demonstrates forced username/password change + Guidance Video |
| **Admin** | `admin@medisaas.demo` | `demo123` | Full clinic control for assigned clinic |
| **Doctor** | `doctor@medisaas.demo` | `demo123` | Personal queue focus, patients, prescriptions, vitals, reports |
| **Receptionist** | `reception@medisaas.demo` | `demo123` | Dashboard, patients, appointments, doctors, billing |

### Two-Section Routes (+ External Clinic Website Connect & Per-Clinic Software Links)
- **Sales Website (Public — no clinic login button)**: `#/` (landing page), `#/pricing` (monthly PKR plans: **Starter Rs 2,999/mo**, **Growth Rs 6,999/mo**, **Pro Rs 15,000/mo**), `#/checkout` (manual Bank / JazzCash / EasyPaisa + screenshot upload), `#/platform-admin` (orders, upgrades, clinics, **Website API** slug + key management, **Data Cleanup** for demo clinic, & **Plans & Pricing** editor).
- **External Clinic Website Connect (Pro Plan, Platform-Admin activated)**: New clinics and upgrades do **not** auto-create or auto-publish a public website. Platform Admin generates a clinic `slug + API key` (`Website API` modal) to connect an external site (`clinic-website/`). The demo clinic (`#/clinic/shifa-care`) remains connected with its seeded demo API key (`msk_demo_shifa_care_public_2026`) as a working live example.
- **Per-Clinic Software Portal**: `#/software/:slug/login` (demo: `#/software/shifa-care/login`) branded with each clinic's logo, name, city, and color. Generic `#/login` redirects back to the sales site with a hint.
- **Inside Clinic Software**: `#/change-credentials`, `#/guidance`, `#/dashboard` (auto-syncs every 15s + PKT timestamp + Advance pending/verified stats), `#/patients`, `#/patient/:id`, `#/appointments` (auto-syncs every 15s + Today/All counts + Website/AI & Advance verification), `#/doctors` (ERP login toggle + Doctor self-profile edit), `#/billing`, `#/staff` (**Admins & Users** with Admins / Doctors / Receptionists tabs), `#/reports`, `#/your-plan` (Super Admin upgrade/downgrade & renewal), `#/settings` (read-only **Website & API** connection status + clinic profile & advance payment rules).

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

### 2. Run `schema.sql` on D1 (or Use One-Click `/api/setup`)

After your first Cloudflare Pages deploy, you can initialize the database in one click by opening:

```
https://<your-site>.pages.dev/api/setup
```

It idempotently creates all tables/indexes and upserts plans (**Starter `2999` / Growth `6999` / Pro `15000`**, monthly only), sets the demo clinic (`shifa-care`) to **Pro**, and seeds demo users, orders, doctors, services, gallery, FAQs, and appointments without deleting any clinic data. You can also verify bindings anytime at `/api/health`.

Alternatively, apply `schema.sql` directly via Wrangler:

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

- `GET /api/setup` — One-click idempotent D1 schema setup & demo seed (`?counts=1` returns accurate counts across active clinics/records)
- `GET /api/health` — Check live binding connectivity (`{ ok, db, kv, files_kv }`)
- `POST /api/auth/signup` — Create clinic, admin user (PBKDF2 hashed), default settings (`website_enabled = 0`), and session
- `POST /api/auth/login` — Verify PBKDF2 password hash and issue `httpOnly` session cookie
- `POST /api/auth/logout` — Delete KV session and clear cookie
- `GET /api/auth/me` — Return active authenticated user (incl. onboarding flags)
- `POST /api/auth/change-credentials` — Forced first-login username & strong password update
- `POST /api/auth/guidance-seen` — Mark guidance video watched/skipped per user
- `GET /api/plans` — Public live plan pricing & features catalog (`?includeInactive=1` requires `platform_admin`)
- `PUT /api/plans` — Update plan names, monthly PKR prices, limits, features, popular & active flags (`platform_admin` only; existing orders keep their original amount)
- `POST /api/subscription-requests` — Public manual payment request with screenshot upload (KV/R2); uses live plan pricing from D1
- `GET /api/platform/requests` — List subscription requests (`platform_admin` only)
- `GET /api/platform/requests/:id/screenshot` — View/download payment proof screenshot (`?download=1`, `platform_admin` only)
- `POST /api/platform/requests/:id/approve` & `/reject` — Provision clinic tenant + `super_admin` (`platform_admin` only; no auto public website created)
- `GET / POST /api/platform/clinics`, `PATCH / DELETE /api/platform/clinics/:id` — List, create, edit, hold/ban/reactivate, soft-remove, reset Super Admin password, and manage **Website API** (`slug`, `allowedOrigins`, `websiteEnabled`, generate/regenerate/revoke SHA-256 hashed API key) (`platform_admin` only)
- `POST /api/platform/cleanup` — Demo clinic (`clinic_demo_1` / `shifa-care`) test-data cleanup with type-to-confirm (`platform_admin` only)
- `GET / PUT / POST /api/guidance` & `GET /api/guidance/video` — Get, set URL, or upload/stream guidance video (KV/R2)
- `GET / POST /api/patients` & `GET / PUT / DELETE /api/patients/:id`
- `GET / POST /api/doctors` & `PATCH / DELETE /api/doctors/:id`
- `GET / POST /api/appointments` & `PATCH / DELETE /api/appointments/:id` (auto token numbering per doctor per day, 5% advance verification & rejection support)
- `GET / POST /api/prescriptions`
- `GET / POST /api/vitals`
- `GET / POST /api/bills` & `PATCH / DELETE /api/bills/:id` (with clinic tax % and verified advance deduction)
- `GET / POST /api/staff` & `PATCH / DELETE /api/staff/:id` (`super_admin` / `admin`; supports optional login credentials)
- `GET / PUT /api/settings` (PUT is `super_admin` / `admin`; supports logo, primary color, advance rules, and guidance video URL/title; cannot self-enable external website or change slug)
- `GET /api/plan` & `POST /api/plan` — Super Admin current plan/expiry/website status & submit monthly upgrade/downgrade request with payment screenshot
- `PATCH /api/settings/api-key` — Update `doctorCanEditFee` policy (`POST`/`DELETE` restricted to `platform_admin` via `/api/platform/clinics/:id`)
- `GET /api/public/software/:slug` — Public non-PII clinic branding for `#/software/:slug/login`
- `GET / POST /api/users` & `PATCH / DELETE /api/users/:id` — Clinic **Admins & Users** management (every new user & password reset forces `must_change_password = 1`)
- `GET /api/files?patient_id=` — List patient document metadata for the active clinic (strictly doctor-scoped for doctor role)
- `POST /api/files` — Multipart upload (PDF/JPG/PNG/WebP, max 10 MB) to KV `FILES_KV` (or optional R2 `FILES`) + D1 metadata insert
- `GET /api/files/:id/download` — Stream private document from KV `FILES_KV` (or optional R2 `FILES`, `?inline=1` for preview) with `X-Content-Type-Options: nosniff`
- `DELETE /api/files/:id` — Delete document from KV `FILES_KV` / R2 `FILES` + D1 (`super_admin`, `admin`, `doctor`)
- `GET /api/reports/summary` (`super_admin`, `admin`, `doctor` — strictly doctor-scoped for doctor role; excludes cancelled appointments from active visit counts)

### External Clinic Website & Booking APIs (`X-Api-Key` + `slug` + `allowed_origins` enforced, rate-limited)

- `GET /api/public/clinic/:slug` — Public clinic profile, services, doctors, gallery, FAQs, reviews (Pro + Platform-Admin API-enabled; returns `401` without valid `X-Api-Key`)
- `GET /api/public/clinic/:slug/slots?doctor_id=&date=` — Open 30-min appointment slots per doctor & date
- `POST /api/public/clinic/:slug/book` — Consent-gated online booking with 5% advance proof upload for totals > Rs 5,000; sets `source='website_ai'`
- `GET /api/public/clinic/:slug/token-status?phone=&token=` — Strict phone + token lookup returning status, advance verification state, and `patientsAhead`
- `POST /api/public/clinic/:slug/reupload-advance` — Re-upload rejected advance payment proof by phone + token
- `POST /api/settings/media` & `GET /api/public/media/:clinicId/:name` — Upload/serve public clinic cover, gallery, and doctor portrait images (JPG/PNG/WebP ≤5 MB)

## Billing from Unpaid Bookings

- `GET /api/bills/unpaid-bookings?patientId=` — Returns unpaid and partially paid non-cancelled appointments for a patient (fully paid bookings hidden), including verified advance credit, open partial bills, and suggested line items.
- `POST /api/bills` & `PATCH /api/bills/:id` — Links bills to `appointment_id`, enforces `409` duplicate full-bill prevention, synchronizes appointment `billing_status` (`unpaid` / `partial` / `paid`) and `paid_total`, and prints booking token/date/time/reason + advance credit on receipts.
- **Quick Billing**: Appointments rows include a **Create Bill** / **Collect Balance** action that deep-links to `/billing?patientId=...&appointmentId=...` with the booking pre-selected.

## Doctor → Admin Inbox & Treatment Schedule Reports

- **Route**: `#/software/:slug/inbox` (**Inbox** for Admin / Super Admin / Receptionist; **Send to Admin** for Doctors).
- `GET /api/inbox` & `POST /api/inbox` — Supports `Treatment Schedule Report`, `Patient Note`, `Leave Request`, `Stock/Equipment Request`, and `General Message` with optional KV attachment (`PDF`/`JPG`/`PNG`/`WebP` ≤10 MB) and up to 10 scheduled follow-up visits per report. Doctors are strictly scoped to their own patients.
- `PATCH /api/inbox/:id` — Admin replies, status updates (`Done`), and read-state tracking (`admin_read` / `doctor_read`).
- `POST /api/inbox/:id/book-visits` — Converts selected follow-up visits from a Treatment Schedule Report into queued appointments (`source='doctor_report'`) with sequential per-doctor tokens, skipping excluded rows and notifying the sending doctor.
- `GET /api/inbox/:id/attachment` — Clinic-scoped attachment download/inline preview.

## Staff Notifications

- `GET /api/notifications` — Role-filtered clinic alerts (new bookings, advance proof reviews, inbox reports/replies, and admin broadcasts) with per-user read tracking (`notification_reads`) and recipient directory.
- `POST /api/notifications` — Admin / Super Admin broadcast alerts targeted to `all_staff`, `doctors`, `admins`, `receptionists`, `front_desk`, or `specific_user` with priority and optional route link.
- `POST /api/notifications/read` — Mark a single alert or all unread alerts as read.

## Standalone Clinic Website Template (`clinic-website/`)

A ready-to-deploy Cloudflare Pages project is included under `clinic-website/` so any Platform-Admin-enabled Pro clinic can host an external website on its own domain with smooth same-page navigation while syncing live with `https://medisaas-clinic.pages.dev`. Set `VITE_CLINIC_SLUG`, `VITE_API_KEY` (generated by Platform Admin; demo key `msk_demo_shifa_care_public_2026` for `shifa-care`), and `VITE_API_BASE_URL`. See `clinic-website/README.md` for custom domain DNS setup.

