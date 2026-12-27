import { all, get, put } from '@/lib/db';
import { apiUser } from '@/lib/auth';
import { enrolled, state, PASS } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const body = await req.json().catch(() => null);
  const lessonId = String(body?.lessonId ?? '').trim();
  const answers = body?.answers && typeof body.answers === 'object' ? body.answers : {};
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
      { error: 'Sequential lock: previous lesson must be completed first' },
      403
    );
  }

  const pid = u.id + lessonId;
  const existing = await get('progress', pid);
  if (lesson.video && !existing?.watched) {
    return jsonResponse(
      { error: 'Watch gate: finish watching the instructional video before taking the quiz' },
      403
    );
  }

  const qs = await all('question', { scope: lessonId });
  if (!qs.length) {
    return jsonResponse({ error: 'No quiz questions configured for this lesson' }, 400);
  }

  const correct = qs.filter((q) => String(answers[q.id] ?? '') === String(q.answer)).length;
  const score = Math.round((100 * correct) / qs.length);
  const passed = Boolean(existing?.passed) || score >= PASS;

  const progress = await put('progress', {
    ...existing,
    id: pid,
    uid: u.id,
    course: lesson.course,
    lesson: lessonId,
    passed,
    bestScore: Math.max(existing?.bestScore ?? 0, score),
    lastAttemptAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'quiz.submit',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'lesson',
    targetId: lessonId,
    ip: getClientIp(req),
    meta: { course: lesson.course, score, passed },
  });

  return jsonResponse({
    score,
    passed,
    passMark: PASS,
    correct,
    total: qs.length,
    nextUnlocked: passed,
    progress,
  });
}
