import { get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import { jsonResponse } from '@/lib/security';
import { state, enrolled } from '@/lib/course';

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const body = await req.json().catch(() => ({}));
  const courseId = String(body?.course ?? '').trim();
  if (!courseId) return jsonResponse({ error: 'course is required' }, 400);

  if (!(await enrolled(u.id, courseId))) {
    return jsonResponse({ error: 'Not enrolled in this course' }, 403);
  }

  const s = await state(u.id, courseId);
  if (!s.complete) {
    return jsonResponse({ error: 'Course not yet complete' }, 400);
  }

  // Already has cert
  const existing = (await get('cert', u.id + ':' + courseId)) || (await get('cert', u.id + courseId));
  if (existing) return jsonResponse({ error: 'Certificate already issued' }, 409);

  const reqId = u.id + ':cert-req:' + courseId;
  const existingReq = await get('cert_req', reqId);
  if (existingReq?.status === 'pending') {
    return jsonResponse({ error: 'Request already submitted' }, 409);
  }

  await put('cert_req', {
    id: reqId,
    uid: u.id,
    course: courseId,
    score: s.total,
    status: 'pending',
    requestedAt: new Date().toISOString(),
  });

  return jsonResponse({ ok: true, message: 'Certificate request submitted. Admin will review shortly.' }, 201);
}
