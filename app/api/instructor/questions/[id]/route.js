import { del, get } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function DELETE(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { id } = await params;
  const existing = await get('question', id);
  if (!existing) return jsonResponse({ error: 'Question not found' }, 404);

  await del(id);
  await auditLog({
    action: 'question.delete',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'question',
    targetId: id,
    ip: getClientIp(req),
  });

  return jsonResponse({ deleted: true, id });
}
