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

Make sure you have Wrangler installed (`npm install -g wrangler` or use `npx wrangler`) and are logged in (`npx wrangler login`).

### 1. Create the D1 SQL Database

```bash
npx wrangler d1 create medis-saas-db
```

Copy the returned `database_id` from the terminal output.

### 2. Create the KV Namespace for Auth Sessions

```bash
npx wrangler kv namespace create SESSIONS
```

Copy the returned `id` from the terminal output.

### 3. Paste IDs into `wrangler.toml`

Open `wrangler.toml` and replace the two placeholder IDs:

```toml
name = "medisaas-clinic"
compatibility_date = "2024-11-01"
pages_build_output_dir = "dist"

[[d1_databases]]
binding = "DB"
database_name = "medis-saas-db"
database_id = "YOUR_ACTUAL_D1_DATABASE_ID"

[[kv_namespaces]]
binding = "SESSIONS"
id = "YOUR_ACTUAL_KV_NAMESPACE_ID"
```

### 4. Run `schema.sql` on D1

Apply the tables, indexes, and seeded demo clinic/users remotely:

```bash
npx wrangler d1 execute medis-saas-db --remote --file=./schema.sql
```

*(Optional local testing: `npx wrangler d1 execute medis-saas-db --local --file=./schema.sql`)*

### 5. Connect GitHub Repo to Cloudflare Pages

1. Push this repository to GitHub.
2. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Select your GitHub repository and configure:
   - **Framework preset**: Vite
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Click **Save and Deploy**.
5. After the first deploy, confirm under **Settings → Bindings** that:
   - D1 Database binding **`DB`** is mapped to `medis-saas-db`
   - KV Namespace binding **`SESSIONS`** is mapped to your `SESSIONS` namespace
6. Trigger a redeploy if you added bindings in the dashboard.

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
- `GET / PUT /api/settings` (PUT is Admin only)
- `GET /api/reports/summary` (Admin & Doctor only)
