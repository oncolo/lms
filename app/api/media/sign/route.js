import { all, get } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { enrolled, state } from '@/lib/course';
import { jsonResponse, signMediaUrl } from '@/lib/security';

export async function GET(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);

  const { searchParams } = new URL(req.url);
  const fileName = searchParams.get('file') || '';
  const lessonId = searchParams.get('lessonId') || '';
  if (!fileName) return jsonResponse({ error: 'file query parameter is required' }, 400);

  const file = await get('file', fileName);
  if (!file) return jsonResponse({ error: 'File not found' }, 404);

  let authorized = hasRole(u, 'instructor');
  if (!authorized && u.role === 'approver') {
    authorized = (await all('enroll')).some((e) => e.receipt === fileName);
  }
  if (!authorized) {
    const lesson = lessonId
      ? await get('lesson', lessonId)
      : (await all('lesson')).find((x) => x.video === fileName || x.material === fileName);
    if (lesson && (lesson.video === fileName || lesson.material === fileName)) {
      const [isEnrolled, st] = await Promise.all([
        enrolled(u.id, lesson.course),
        state(u.id, lesson.course),
      ]);
      authorized = isEnrolled && st.list.some((x) => x.id === lesson.id && x.open);
    } else {
      authorized =
        file.owner === u.id ||
        (await all('consult', { uid: u.id })).some((c) => c.deliverable === fileName);
    }
  }

  if (!authorized) {
    return jsonResponse({ error: 'Access denied for this media resource' }, 403);
  }

  const signed = signMediaUrl({ fileName, userId: u.id, lessonId, ttlSeconds: 900 });
  return jsonResponse(signed);
}
