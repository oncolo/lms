import { all, del, get, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { enrolled, state } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse, sanitizeQuestionForClient, signMediaUrl } from '@/lib/security';

export async function GET(_req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const { id, lessonId } = await params;
  const lesson = await get('lesson', lessonId);
  if (!lesson || lesson.course !== id) {
    return jsonResponse({ error: 'Lesson not found' }, 404);
  }

  const isStaff = hasRole(u, 'instructor', 'approver');
  if (!isStaff) {
    if (!(await enrolled(u.id, id))) {
      return jsonResponse({ error: 'Enrollment not approved for this course' }, 403);
    }
    const st = await state(u.id, id);
    const current = st.list.find((x) => x.id === lessonId);
    if (!current?.open) {
      return jsonResponse(
        { error: 'Sequential lock: complete previous lesson and mastery quiz first' },
        403
      );
    }
  }

  const prog = await get('progress', u.id + lessonId);
  const questions = (await all('question', { scope: lessonId })).map(sanitizeQuestionForClient);
  const videoSigned = lesson.video
    ? signMediaUrl({ fileName: lesson.video, userId: u.id, lessonId })
    : null;
  const materialSigned = lesson.material
    ? signMediaUrl({ fileName: lesson.material, userId: u.id, lessonId })
    : null;

  return jsonResponse({
    lesson: {
      id: lesson.id,
      course: lesson.course,
      module: lesson.module,
      topic: lesson.topic,
      subTopic: lesson.subTopic || '',
      title: lesson.title,
      order: lesson.order,
      videoUrl: videoSigned?.url || null,
      videoExpiresAt: videoSigned?.expiresAt || null,
      materialUrl: materialSigned?.url || null,
      materialExpiresAt: materialSigned?.expiresAt || null,
    },
    progress: {
      watched: Boolean(prog?.watched),
      passed: Boolean(prog?.passed),
      bestScore: prog?.bestScore ?? null,
    },
    quizUnlocked: !lesson.video || Boolean(prog?.watched) || isStaff,
    questions,
  });
}

export async function PATCH(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { id, lessonId } = await params;
  const lesson = await get('lesson', lessonId);
  if (!lesson || lesson.course !== id) return jsonResponse({ error: 'Lesson not found' }, 404);

  const body = await req.json().catch(() => ({}));
  const updated = await put('lesson', {
    ...lesson,
    ...(body.module !== undefined && [1, 2, 3].includes(Number(body.module)) && { module: Number(body.module) }),
    ...(body.topic !== undefined && { topic: String(body.topic).trim() }),
    ...(body.subTopic !== undefined && { subTopic: String(body.subTopic).trim() }),
    ...(body.title !== undefined && { title: String(body.title).trim() }),
    ...(body.order !== undefined && { order: Number(body.order) }),
    updatedAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'lesson.update',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'lesson',
    targetId: lessonId,
    ip: getClientIp(req),
  });

  return jsonResponse({ lesson: updated });
}

export async function DELETE(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { id, lessonId } = await params;
  const lesson = await get('lesson', lessonId);
  if (!lesson || lesson.course !== id) return jsonResponse({ error: 'Lesson not found' }, 404);

  await del(lessonId);
  await auditLog({
    action: 'lesson.delete',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'lesson',
    targetId: lessonId,
    ip: getClientIp(req),
  });

  return jsonResponse({ deleted: true, id: lessonId });
}
