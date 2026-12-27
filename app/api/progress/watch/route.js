import { get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import { enrolled, state } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const body = await req.json().catch(() => null);
  const lessonId = String(body?.lessonId ?? '').trim();
  if (!lessonId) return jsonResponse({ error: 'lessonId is required' }, 400);

  const lesson = await get('lesson', lessonId);
  if (!lesson) return jsonResponse({ error: 'Lesson not found' }, 404);

  if (!(await enrolled(u.id, lesson.course))) {
    return jsonResponse({ error: 'Enrollment not approved for this course' }, 403);
  }

  const st = await state(u.id, lesson.course);
  const current = st.list.find((x) => x.id === lessonId);
  if (!current?.open) {
    return jsonResponse(
      { error: 'Sequential lock: previous lesson must be passed first' },
      403
    );
  }

  const pid = u.id + lessonId;
  const existing = await get('progress', pid);
  const progress = await put('progress', {
    ...existing,
    id: pid,
    uid: u.id,
    course: lesson.course,
    lesson: lessonId,
    watched: true,
    watchedAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'lesson.watch_complete',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'lesson',
    targetId: lessonId,
    ip: getClientIp(req),
    meta: { course: lesson.course },
  });

  return jsonResponse({ ok: true, progress });
}
