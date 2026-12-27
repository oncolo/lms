import { randomUUID } from 'node:crypto';
import { getMany, get, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { jsonResponse } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor', 'approver')) return jsonResponse({ error: 'Staff role required' }, 403);

  const courseId = new URL(req.url).searchParams.get('course') || '';
  const data = await getMany(['course', 'enroll', 'user', 'session', 'live_class']);
  const now = Date.now();
  const onlineIds = new Set(data.session.filter((s) => s.exp > now).map((s) => s.uid));
  const userMap = new Map(data.user.map((x) => [x.id, x]));
  const rooms = globalThis[Symbol.for('universal.lms.liveRooms')] || new Map();

  const getInRoomIds = (liveId) => {
    if (!liveId) return new Set();
    const room = rooms.get(liveId);
    if (!room) return new Set();
    const ids = new Set();
    for (const p of room.peers.values()) {
      if (now - p.lastSeen <= 20_000) ids.add(p.uid);
    }
    return ids;
  };

  const courses = data.course.map((c) => {
    const enrolled = data.enroll.filter((e) => e.course === c.id && e.status === 'approved');
    const activeLive = data.live_class.find((lc) => lc.course === c.id && lc.status === 'live') || null;
    const inRoomIds = getInRoomIds(activeLive?.id);
    const onlineCount = enrolled.filter((e) => inRoomIds.has(e.uid) || onlineIds.has(e.uid)).length;
    const inRoomCount = enrolled.filter((e) => inRoomIds.has(e.uid)).length;
    return {
      id: c.id,
      title: c.title,
      kind: c.kind,
      published: !!c.published,
      enrolledCount: enrolled.length,
      onlineCount,
      inRoomCount,
      activeLive,
    };
  });

  if (!courseId) {
    return jsonResponse({ courses });
  }

  const activeLiveForCourse = data.live_class.find((lc) => lc.course === courseId && lc.status === 'live') || null;
  const activeInRoomIds = getInRoomIds(activeLiveForCourse?.id);

  const students = data.enroll
    .filter((e) => e.course === courseId && e.status === 'approved')
    .map((e) => {
      const stu = userMap.get(e.uid);
      if (!stu) return null;
      const inRoom = activeInRoomIds.has(stu.id);
      const online = inRoom || onlineIds.has(stu.id);
      return {
        id: stu.id,
        name: stu.name || stu.email,
        email: stu.email,
        phone: stu.phone || '',
        inRoom,
        online,
      };
    })
    .filter(Boolean)
    .sort((a, b) => Number(b.inRoom) - Number(a.inRoom) || Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));

  const sessions = data.live_class
    .filter((lc) => lc.course === courseId)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  return jsonResponse({ courses, students, sessions });
}

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const body = await req.json().catch(() => ({}));
  const courseId = String(body.course || '').trim();
  const title = String(body.title || '').trim();
  const type = body.type === 'external' ? 'external' : 'builtin';
  const link = String(body.link || '').trim();
  const note = String(body.note || '').trim();

  if (!courseId || !title) {
    return jsonResponse({ error: 'Course and session title are required.' }, 400);
  }
  const course = await get('course', courseId);
  if (!course) return jsonResponse({ error: 'Course not found.' }, 404);
  if (type === 'external' && (!link || !/^https:\/\//i.test(link))) {
    return jsonResponse({ error: 'External meeting link must start with https://' }, 400);
  }

  const id = randomUUID();
  const roomUrl = type === 'builtin' ? `/meet/${id}` : link;
  const session = await put('live_class', {
    id,
    course: courseId,
    title,
    type,
    link: roomUrl,
    note,
    when: new Date().toISOString().slice(0, 16).replace('T', ' '),
    status: 'live',
    hostId: u.id,
    hostName: u.name || u.email,
    createdAt: new Date().toISOString(),
  });

  return jsonResponse({ session }, 201);
}

export async function PATCH(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const body = await req.json().catch(() => ({}));
  const id = String(body.id || '').trim();
  const status = String(body.status || 'ended').trim();
  if (!id || !['scheduled', 'live', 'ended'].includes(status)) {
    return jsonResponse({ error: 'Valid session id and status are required.' }, 400);
  }
  const existing = await get('live_class', id);
  if (!existing) return jsonResponse({ error: 'Session not found.' }, 404);
  const updated = await put('live_class', { ...existing, status, updatedAt: new Date().toISOString() });
  return jsonResponse({ session: updated });
}
