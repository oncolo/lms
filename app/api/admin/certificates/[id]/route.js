import { get, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { jsonResponse, auditLog, getClientIp } from '@/lib/security';

export async function PATCH(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'approver')) return jsonResponse({ error: 'Approver or Super Admin role required' }, 403);

  const rawId = (await params).id;
  const id = decodeURIComponent(String(rawId || ''));
  const cert = await get('cert', id);
  if (!cert) return jsonResponse({ error: 'Certificate not found' }, 404);

  const body = await req.json().catch(() => ({}));
  const { action, note, holderName, date, score } = body;

  if (action === 'revoke') {
    await put('cert', { ...cert, revoked: true, revokedBy: u.id, revokedAt: new Date().toISOString(), revokeNote: note || '' });
    await auditLog({ action: 'cert.revoke', actorId: u.id, actorRole: u.role, targetType: 'cert', targetId: id, ip: getClientIp(req), meta: { serial: cert.serial, note } });
    return jsonResponse({ ok: true, message: 'Certificate revoked.' });
  }
  if (action === 'restore') {
    await put('cert', { ...cert, revoked: false, revokedBy: null, revokedAt: null, revokeNote: null });
    await auditLog({ action: 'cert.restore', actorId: u.id, actorRole: u.role, targetType: 'cert', targetId: id, ip: getClientIp(req), meta: { serial: cert.serial } });
    return jsonResponse({ ok: true, message: 'Certificate restored.' });
  }
  if (action === 'flag') {
    const nowFlagged = !cert.flagged;
    await put('cert', { ...cert, flagged: nowFlagged, flagNote: note || cert.flagNote || '', flaggedBy: u.id, flaggedAt: new Date().toISOString() });
    await auditLog({ action: 'cert.flag', actorId: u.id, actorRole: u.role, targetType: 'cert', targetId: id, ip: getClientIp(req), meta: { serial: cert.serial, flagged: nowFlagged } });
    return jsonResponse({ ok: true, message: nowFlagged ? 'Certificate flagged for review.' : 'Flag removed.' });
  }
  if (action === 'edit') {
    if (holderName) {
      const holder = await get('user', cert.uid);
      if (holder) await put('user', { ...holder, name: holderName });
    }
    const updated = { ...cert, editedBy: u.id, editedAt: new Date().toISOString() };
    if (date) updated.date = date;
    if (score != null) updated.score = Number(score);
    await put('cert', updated);
    await auditLog({ action: 'cert.edit', actorId: u.id, actorRole: u.role, targetType: 'cert', targetId: id, ip: getClientIp(req), meta: { serial: cert.serial } });
    return jsonResponse({ ok: true, message: 'Certificate updated.' });
  }
  return jsonResponse({ error: 'Unknown action' }, 400);
}
