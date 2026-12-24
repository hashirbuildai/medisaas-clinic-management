import { PagesFunction } from '../_types';
import {
  DEFAULT_PLANS,
  DbPlanDto,
  cleanStr,
  errorJson,
  getCookie,
  json,
  normalizeRole,
  parseJsonArray,
  parseJsonBody,
  requireAuth,
  SESSION_COOKIE,
} from '../_lib';

const ALLOWED_PLAN_IDS = new Set(['Starter', 'Growth', 'Pro']);

function mapRow(row: Record<string, unknown>): DbPlanDto {
  const id = (ALLOWED_PLAN_IDS.has(String(row.id)) ? String(row.id) : 'Growth') as DbPlanDto['id'];
  const monthlyPkr = Math.max(0, Math.round(Number(row.monthly_pkr || 0)));
  const yearlyRaw = row.yearly_pkr;
  const yearlyPkr =
    yearlyRaw === null || yearlyRaw === undefined || yearlyRaw === '' || Number(yearlyRaw) <= 0
      ? null
      : Math.round(Number(yearlyRaw));
  return {
    id,
    tier: id,
    name: cleanStr(row.name, 60) || id,
    monthlyPkr,
    yearlyPkr,
    tagline: cleanStr(row.tagline, 200),
    doctorLimit: cleanStr(row.doctor_limit, 60) || '1 Doctor',
    staffLimit: cleanStr(row.staff_limit, 60) || 'Up to 3 Staff',
    features: parseJsonArray(row.features_json),
    popular: Boolean(Number(row.popular)),
    active: row.active === undefined ? true : Boolean(Number(row.active)),
    sortOrder: Number(row.sort_order || 0),
  };
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const url = new URL(request.url);
  const wantInactive = url.searchParams.get('includeInactive') === '1';

  // Only platform_admin sessions can view inactive plans
  let includeInactive = false;
  if (wantInactive) {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) {
      const raw = await env.SESSIONS.get(`session:${token}`);
      if (raw) {
        try {
          const session = JSON.parse(raw) as { role?: string };
          if (normalizeRole(session.role || '') === 'platform_admin') {
            includeInactive = true;
          }
        } catch {
          // ignore
        }
      }
    }
  }

  try {
    const query = includeInactive
      ? 'SELECT * FROM plans ORDER BY sort_order ASC, id ASC'
      : 'SELECT * FROM plans WHERE active = 1 ORDER BY sort_order ASC, id ASC';
    const { results } = await env.DB.prepare(query).all<Record<string, unknown>>();
    if (results && results.length > 0) {
      return json({ plans: results.map(mapRow) });
    }
  } catch {
    // Fall back to defaults if plans table has not yet been applied
  }

  return json({ plans: DEFAULT_PLANS });
};

export const onRequestPut: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env, ['platform_admin']);
  if ('response' in auth) return auth.response;

  const body = await parseJsonBody<{ plans?: unknown[] } & Record<string, unknown>>(request);
  if (!body) return errorJson('Invalid JSON payload.', 400);

  const items = Array.isArray(body.plans) ? body.plans : body.id ? [body] : [];
  if (items.length === 0) {
    return errorJson('At least one plan update is required.', 400);
  }

  const statements = [];
  const saved: DbPlanDto[] = [];

  for (let i = 0; i < items.length; i++) {
    const raw = (items[i] || {}) as Record<string, unknown>;
    const idRaw = String(raw.id || raw.tier || '');
    if (!ALLOWED_PLAN_IDS.has(idRaw)) {
      return errorJson(`Invalid plan identifier: ${idRaw}`, 400);
    }
    const id = idRaw as DbPlanDto['id'];
    const name = cleanStr(raw.name, 60) || id;
    const monthlyPkr = Math.round(Number(raw.monthlyPkr));
    if (!Number.isFinite(monthlyPkr) || monthlyPkr < 1 || monthlyPkr > 5_000_000) {
      return errorJson(`Monthly price for ${name} must be between PKR 1 and PKR 5,000,000.`, 400);
    }

    let yearlyPkr: number | null = null;
    if (raw.yearlyPkr !== null && raw.yearlyPkr !== undefined && raw.yearlyPkr !== '') {
      const y = Math.round(Number(raw.yearlyPkr));
      if (!Number.isFinite(y) || y < 1 || y > 50_000_000) {
        return errorJson(`Yearly price for ${name} must be a valid positive number or left blank for auto 10x.`, 400);
      }
      yearlyPkr = y;
    }

    const tagline = cleanStr(raw.tagline, 200);
    const doctorLimit = cleanStr(raw.doctorLimit, 60) || '1 Doctor';
    const staffLimit = cleanStr(raw.staffLimit, 60) || 'Up to 3 Staff';
    const features = Array.isArray(raw.features)
      ? raw.features
          .map((f) => cleanStr(f, 140))
          .filter(Boolean)
          .slice(0, 20)
      : [];
    const popular = Boolean(raw.popular);
    const active = raw.active === undefined ? true : Boolean(raw.active);
    const sortOrder = Number.isFinite(Number(raw.sortOrder)) ? Math.round(Number(raw.sortOrder)) : i + 1;

    statements.push(
      env.DB.prepare(
        `INSERT INTO plans (
           id, name, monthly_pkr, yearly_pkr, tagline, doctor_limit, staff_limit,
           features_json, popular, active, sort_order, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           monthly_pkr = excluded.monthly_pkr,
           yearly_pkr = excluded.yearly_pkr,
           tagline = excluded.tagline,
           doctor_limit = excluded.doctor_limit,
           staff_limit = excluded.staff_limit,
           features_json = excluded.features_json,
           popular = excluded.popular,
           active = excluded.active,
           sort_order = excluded.sort_order,
           updated_at = datetime('now')`
      ).bind(
        id,
        name,
        monthlyPkr,
        yearlyPkr,
        tagline,
        doctorLimit,
        staffLimit,
        JSON.stringify(features),
        popular ? 1 : 0,
        active ? 1 : 0,
        sortOrder
      )
    );

    saved.push({
      id,
      tier: id,
      name,
      monthlyPkr,
      yearlyPkr,
      tagline,
      doctorLimit,
      staffLimit,
      features,
      popular,
      active,
      sortOrder,
    });
  }

  await env.DB.batch(statements);
  return json({ ok: true, plans: saved.sort((a, b) => a.sortOrder - b.sortOrder) });
};
