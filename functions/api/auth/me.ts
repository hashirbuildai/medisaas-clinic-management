import { PagesFunction } from '../_types';
import { json, requireAuth } from '../_lib';

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  const auth = await requireAuth(request, env);
  if ('response' in auth) return auth.response;

  const { session } = auth;
  return json({
    user: {
      id: session.userId,
      name: session.name,
      email: session.email,
      role: session.role,
      doctorId: session.doctorId || undefined,
    },
    clinicId: session.clinicId,
  });
};
