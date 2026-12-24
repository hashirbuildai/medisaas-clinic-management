import { PagesFunction } from '../_types';
import { json, requireAuth } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { session } = auth;
  let clinicSlug = session.clinicSlug || '';
  if (!clinicSlug && session.clinicId && session.role !== 'platform_admin') {
    const c = await env.DB.prepare('SELECT slug FROM clinics WHERE id = ? LIMIT 1')
      .bind(session.clinicId)
      .first<{ slug: string | null }>();
    clinicSlug = c?.slug || '';
  }

  return json({
    user: {
      id: session.userId,
      name: session.name,
      username: session.username || undefined,
      email: session.email,
      role: session.role,
      doctorId: session.doctorId || undefined,
      clinicSlug: clinicSlug || undefined,
      mustChangePassword: Boolean(session.mustChangePassword),
      guidanceSeen: Boolean(session.guidanceSeen),
    },
    clinicId: session.clinicId,
    clinicSlug,
  });
};
