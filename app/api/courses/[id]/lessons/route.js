import { get, put, save } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { enrolled, lessons, state } from '@/lib/course';
import { auditLog, getClientIp, jsonResponse } from '@/lib/security';

export async function GET(_req, { params }) {
  const { id } = await params;
  const course = await get('course', id);
  if (!course) return jsonResponse({ error: 'Course not found' }, 404);

  const u = await apiUser();
  const isStaff = hasRole(u, 'instructor', 'approver');
  if (u && (isStaff || (await enrolled(u.id, id)))) {
    const st = await state(u.id, id);
    return jsonResponse({
      lessons: st.list.map((l) => ({
        id: l.id,
        course: l.course,
        module: l.module,
        topic: l.topic,
        subTopic: l.subTopic || '',
        title: l.title,
        order: l.order,
        open: isStaff ? true : l.open,
        watched: l.watched,
        done: l.done,
        hasVideo: Boolean(l.video),
        hasMaterial: Boolean(l.material),
        ...(isStaff ? { video: l.video || '', material: l.material || '' } : {}),
      })),
    });
  }

  const list = await lessons(id);
  return jsonResponse({
    lessons: list.map((l) => ({
      id: l.id,
      module: l.module,
      topic: l.topic,
      title: l.title,
      order: l.order,
      open: false,
      hasVideo: Boolean(l.video),
      hasMaterial: Boolean(l.material),
    })),
  });
}

export async function POST(req, { params }) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const { id } = await params;
  const course = await get('course', id);
  if (!course) return jsonResponse({ error: 'Course not found' }, 404);

  const ct = req.headers.get('content-type') || '';
  let data = {};
  let video = '';
  let material = '';
  let docUrl = '';

  try {
    if (ct.includes('multipart/form-data')) {
      const form = await req.formData();
      data = {
        module: Number(form.get('module') || 1),
        topic: String(form.get('topic') || '').trim(),
        subTopic: String(form.get('subTopic') || '').trim(),
        title: String(form.get('title') || '').trim(),
        order: Number(form.get('order') || 1),
      };
      video = await save(form.get('video'), u.id) || String(form.get('videoUrl') || '').trim();
      material = await save(form.get('material'), u.id);
      docUrl = String(form.get('docUrl') || '').trim();
    } else {
      const body = await req.json().catch(() => null);
      data = {
        module: Number(body?.module || 1),
        topic: String(body?.topic || '').trim(),
        subTopic: String(body?.subTopic || '').trim(),
        title: String(body?.title || '').trim(),
        order: Number(body?.order || 1),
      };
      video = String(body?.video || body?.videoUrl || '').trim();
      material = String(body?.material || '').trim();
      docUrl = String(body?.docUrl || '').trim();
    }
  } catch (err) {
    console.error('Lesson upload parse error:', err);
    return jsonResponse({ error: err?.message || 'Failed to process uploaded file' }, 500);
  }

  if (!data.topic || !data.title || ![1, 2, 3].includes(data.module)) {
    return jsonResponse({ error: 'Valid module (1-3), topic, and title are required' }, 400);
  }

  const lesson = await put('lesson', {
    course: id,
    ...data,
    video,
    material,
    docUrl,
    createdBy: u.id,
    createdAt: new Date().toISOString(),
  });

  await auditLog({
    action: 'lesson.create',
    actorId: u.id,
    actorRole: u.role,
    targetType: 'lesson',
    targetId: lesson.id,
    ip: getClientIp(req),
    meta: { course: id, module: lesson.module, topic: lesson.topic },
  });

  return jsonResponse({ lesson }, 201);
}
