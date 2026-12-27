import { get, put, save } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

const ALLOWED_STATUS = new Set(['submitted', 'scheduled', 'delivered']);

export async function GET(_req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const { id } = await params;
  const record = await get('consult', id);
  if (!record) return jsonResponse({ error: 'Consultancy request not found' }, 404);

  if (record.uid !== u.id && !hasRole(u, 'instructor', 'approver')) {
    return jsonResponse({ error: 'Forbidden' }, 403);
  }

  return jsonResponse({ request: record });
}

export async function PATCH(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor/Consultant role required' }, 403);

  const { id } = await params;
  const existing = await get('consult', id);
  if (!existing) return jsonResponse({ error: 'Consultancy request not found' }, 404);

  const ct = req.headers.get('content-type') || '';
  let status = existing.status;
  let link = existing.link || '';
  let when = existing.when || '';
  let note = existing.note || '';
  let deliverable = existing.deliverable || '';

  if (ct.includes('multipart/form-data')) {
    const form = await req.formData();
    const s = String(form.get('status') || '').trim();
    if (ALLOWED_STATUS.has(s)) status = s;
    if (form.get('link') !== null) link = String(form.get('link')).trim();
    if (form.get('when') !== null) when = String(form.get('when')).trim();
    if (form.get('note') !== null) note = String(form.get('note')).trim();
    const uploaded = await save(form.get('file'), u.id);
    if (uploaded) deliverable = uploaded;
  } else {
    const body = await req.json().catch(() => ({}));
    if (body.status && ALLOWED_STATUS.has(body.status)) status = body.status;
    if (body.link !== undefined) link = String(body.link).trim();
    if (body.when !== undefined) when = String(body.when).trim();
    if (body.note !== undefined) note = String(body.note).trim();
  }

  if (link && !/^https:\/\//i.test(link)) {
    return jsonResponse({ error: 'Meeting link must use https://' }, 400);
  }

  const updated = await put('consult', {
    ...existing,
    status,
    link,
    when,
    note,
    deliverable,
    updatedBy: u.id,
    updatedAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'consultancy.update',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'consult',
    targetId: id,
    ip: getClientIp(req),
    meta: { status },
  });

  return jsonResponse({ request: updated });
}
