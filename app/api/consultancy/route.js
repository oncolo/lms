import { all, put, save } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function GET() {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const isStaff = hasRole(u, 'instructor', 'approver');
  const requests = isStaff ? await all('consult') : await all('consult', { uid: u.id });
  return jsonResponse({ requests, count: requests.length });
}

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const ct = req.headers.get('content-type') || '';
  let service = '';
  let details = '';
  let when = '';
  let doc = '';

  if (ct.includes('multipart/form-data')) {
    const form = await req.formData();
    service = String(form.get('service') || '').trim();
    details = String(form.get('details') || '').trim();
    when = String(form.get('when') || '').trim();
    doc = await save(form.get('doc'), u.id);
  } else {
    const body = await req.json().catch(() => null);
    service = String(body?.service || '').trim();
    details = String(body?.details || '').trim();
    when = String(body?.when || '').trim();
  }

  if (!service || !details) {
    return jsonResponse({ error: 'service and details are required' }, 400);
  }

  const record = await put('consult', {
    uid: u.id,
    service,
    details,
    when,
    doc,
    status: 'submitted',
    createdAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'consultancy.create',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'consult',
    targetId: record.id,
    ip: getClientIp(req),
    meta: { service },
  });

  return jsonResponse({ request: record }, 201);
}
