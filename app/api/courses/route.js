import { all, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function GET(req) {
  const u = await apiUser();
  const isStaff = hasRole(u, 'instructor', 'approver');
  const { searchParams } = new URL(req.url);
  const kind = searchParams.get('kind') || '';
  const search = (searchParams.get('q') || '').toLowerCase();

  let list = await all('course');
  if (!isStaff) list = list.filter((c) => c.published);
  if (kind) list = list.filter((c) => c.kind === kind);
  if (search) list = list.filter((c) => c.title.toLowerCase().includes(search));

  return jsonResponse({ courses: list, count: list.length });
}

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const body = await req.json().catch(() => null);
  const title = String(body?.title ?? '').trim();
  const kind = body?.kind === 'consultancy' ? 'consultancy' : 'training';
  if (!title) return jsonResponse({ error: 'Course title is required' }, 400);

  const course = await put('course', {
    title,
    kind,
    description: String(body?.description ?? '').trim(),
    emi: Boolean(body?.emi),
    published: Boolean(body?.published),
    createdBy: u.id,
    createdAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'course.create',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'course',
    targetId: course.id,
    ip: getClientIp(req),
    meta: { title, kind },
  });

  return jsonResponse({ course }, 201);
}
