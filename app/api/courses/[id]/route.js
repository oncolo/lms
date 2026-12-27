import { all, del, get, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { enrolled, lessons, state, EXAM, WEIGHT } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function GET(_req, { params }) {
  const { id } = await params;
  const course = await get('course', id);
  if (!course) return jsonResponse({ error: 'Course not found' }, 404);

  const u = await apiUser();
  const isStaff = hasRole(u, 'instructor', 'approver');
  if (!course.published && !isStaff) {
    return jsonResponse({ error: 'Course is not published' }, 403);
  }

  const isEnrolled = u ? await enrolled(u.id, id) : false;
  if (u && (isEnrolled || isStaff)) {
    const st = await state(u.id, id);
    const modules = [1, 2, 3].map((m) => ({
      module: m,
      lessons: st.list
        .filter((l) => l.module === m)
        .map((l) => ({
          id: l.id,
          module: l.module,
          topic: l.topic,
          title: l.title,
          order: l.order,
          hasVideo: Boolean(l.video),
          hasMaterial: Boolean(l.material),
          open: isStaff ? true : l.open,
          watched: l.watched,
          done: l.done,
        })),
    }));
    const exams = [1, 2, 3, 4].map((k) => ({
      k,
      name: EXAM[k],
      weight: WEIGHT[k],
      unlocked: isStaff ? true : st.unlocked(k),
      bestScore: st.best[k] ?? null,
    }));
    return jsonResponse({
      course,
      enrolled: isEnrolled,
      modules,
      exams,
      weightedTotal: st.total,
      complete: st.complete,
    });
  }

  const rawLessons = await lessons(id);
  const modules = [1, 2, 3].map((m) => ({
    module: m,
    lessons: rawLessons
      .filter((l) => l.module === m)
      .map((l) => ({
        id: l.id,
        module: l.module,
        topic: l.topic,
        title: l.title,
        order: l.order,
        hasVideo: Boolean(l.video),
        hasMaterial: Boolean(l.material),
        open: false,
      })),
  }));

  return jsonResponse({ course, enrolled: false, modules });
}

export async function PATCH(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { id } = await params;
  const existing = await get('course', id);
  if (!existing) return jsonResponse({ error: 'Course not found' }, 404);

  const ct = req.headers.get('content-type') || '';
  let body = {};
  if (ct.includes('multipart/form-data')) {
    const fd = await req.formData();
    const { save } = await import('@/lib/db');
    const thumbFile = fd.get('thumb');
    const savedThumb = thumbFile && thumbFile.size > 0 ? await save(thumbFile, u.id) : '';
    body = {
      title: fd.has('title') ? String(fd.get('title') || '').trim() : undefined,
      kind: fd.has('kind') ? String(fd.get('kind') || '').trim() : undefined,
      price: fd.has('price') ? Number(fd.get('price') || 0) : undefined,
      emi: fd.get('emi') === 'on' || fd.get('emi') === 'true',
      published: fd.get('published') === 'on' || fd.get('published') === 'true',
      ...(savedThumb ? { thumb: savedThumb } : {}),
    };
  } else {
    body = await req.json().catch(() => ({}));
  }

  const updated = await put('course', {
    ...existing,
    ...(body.title !== undefined && body.title !== '' && { title: String(body.title).trim() }),
    ...(body.description !== undefined && { description: String(body.description).trim() }),
    ...(body.kind !== undefined && { kind: body.kind === 'consultancy' ? 'consultancy' : 'training' }),
    ...(body.price !== undefined && { price: Number(body.price) || 0 }),
    ...(body.emi !== undefined && { emi: Boolean(body.emi) }),
    ...(body.published !== undefined && { published: Boolean(body.published) }),
    ...(body.thumb !== undefined && { thumb: String(body.thumb) }),
    updatedAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'course.update',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'course',
    targetId: id,
    ip: getClientIp(req),
    meta: { published: updated.published, price: updated.price },
  });

  return jsonResponse({ course: updated, message: `Updated "${updated.title}".` });
}

export async function DELETE(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'super')) return jsonResponse({ error: 'Super Admin role required' }, 403);

  const { id } = await params;
  const existing = await get('course', id);
  if (!existing) return jsonResponse({ error: 'Course not found' }, 404);

  const [courseLessons, allQuestions, courseLives] = await Promise.all([
    all('lesson', { course: id }),
    all('question'),
    all('live_class', { course: id }),
  ]);
  const lessonIds = new Set(courseLessons.map((l) => l.id));
  const examScopes = new Set([1, 2, 3, 4].map((k) => `${id}:${k}`));

  for (const q of allQuestions) {
    if (lessonIds.has(q.scope) || examScopes.has(q.scope)) await del(q.id);
  }
  await Promise.all([
    ...courseLessons.map((l) => del(l.id)),
    ...courseLives.map((lc) => del(lc.id)),
    del(id),
  ]);

  await auditLog({
    action: 'course.delete',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'course',
    targetId: id,
    ip: getClientIp(req),
    meta: { title: existing.title },
  });

  return jsonResponse({ ok: true, message: `Deleted "${existing.title}".` });
}
