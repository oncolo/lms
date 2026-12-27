import { randomUUID } from 'node:crypto';
import { all, get, put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { enrolled } from '@/lib/course';
import { jsonResponse } from '@/lib/security';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// In-memory room state (single-process Node/SQLite) for ultra-low-latency WebRTC signaling
const ROOMS_KEY = Symbol.for('universal.lms.liveRooms');
if (!globalThis[ROOMS_KEY]) {
  globalThis[ROOMS_KEY] = new Map();
}
const ROOMS = globalThis[ROOMS_KEY];
const STALE_MS = 20_000;

function getRoom(roomId) {
  let room = ROOMS.get(roomId);
  if (!room) {
    room = {
      peers: new Map(),   // peerId -> { peerId, uid, name, role, mic, cam, screen, hand, joinedAt, lastSeen }
      signals: [],        // { seq, to, from, type, payload, ts }
      chat: [],           // { id, uid, name, role, text, ts }
      seq: 0,
      forceMutedAt: 0,
    };
    ROOMS.set(roomId, room);
  }
  return room;
}

function prunePeers(room) {
  const now = Date.now();
  for (const [pid, p] of room.peers.entries()) {
    if (now - p.lastSeen > STALE_MS) {
      room.peers.delete(pid);
    }
  }
  // Trim old signals older than 60s
  const cutoff = now - 60_000;
  if (room.signals.length > 200) {
    room.signals = room.signals.filter((s) => s.ts > cutoff);
  }
  if (room.chat.length > 300) {
    room.chat = room.chat.slice(-300);
  }
}

async function authorize(roomId) {
  const u = await apiUser();
  if (!u) return { error: jsonResponse({ error: 'Authentication required' }, 401) };

  const lc = await get('live_class', roomId);
  if (!lc) return { error: jsonResponse({ error: 'Live session not found' }, 404) };

  const isStaff = hasRole(u, 'instructor', 'approver');
  const isHost = ['super', 'instructor'].includes(u.role) || lc.hostId === u.id;
  if (!isStaff) {
    const ok = await enrolled(u.id, lc.course);
    if (!ok) return { error: jsonResponse({ error: 'Enrolled access required' }, 403) };
  }
  return { u, lc, isHost };
}

export async function GET(req, { params }) {
  const { id } = await params;
  const auth = await authorize(id);
  if (auth.error) return auth.error;

  const url = new URL(req.url);
  const peerId = String(url.searchParams.get('peerId') || '').trim();
  const since = Number(url.searchParams.get('since') || 0);
  const chatSince = Number(url.searchParams.get('chatSince') || 0);

  const room = getRoom(id);
  const now = Date.now();
  if (peerId && room.peers.has(peerId)) {
    room.peers.get(peerId).lastSeen = now;
  }
  prunePeers(room);

  const signals = peerId
    ? room.signals.filter((s) => s.seq > since && s.to === peerId)
    : [];
  const lastSeq = room.signals.length ? room.signals[room.signals.length - 1].seq : since;
  const chat = room.chat.filter((m) => m.ts > chatSince);

  const peerList = Array.from(room.peers.values());

  // For hosts, return full course enrollment roster split by presence: in_room | online | offline
  let roster = undefined;
  if (auth.isHost) {
    const [enrolls, users, sessions] = await Promise.all([
      all('enroll', { course: auth.lc.course, status: 'approved' }),
      all('user'),
      all('session'),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const inRoomIds = new Set(peerList.map((p) => p.uid));
    const onlineIds = new Set(sessions.filter((s) => s.exp > now).map((s) => s.uid));
    roster = enrolls
      .map((e) => {
        const stu = userMap.get(e.uid);
        if (!stu) return null;
        const status = inRoomIds.has(stu.id)
          ? 'in_room'
          : onlineIds.has(stu.id)
            ? 'online'
            : 'offline';
        return {
          id: stu.id,
          name: stu.name || stu.email,
          email: stu.email,
          status,
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        const order = { in_room: 0, online: 1, offline: 2 };
        return (order[a.status] - order[b.status]) || a.name.localeCompare(b.name);
      });
  }

  return jsonResponse({
    status: auth.lc.status,
    peers: peerList,
    signals,
    lastSeq,
    chat,
    forceMutedAt: room.forceMutedAt,
    ...(roster ? { roster } : {}),
  });
}

export async function POST(req, { params }) {
  const { id } = await params;
  const auth = await authorize(id);
  if (auth.error) return auth.error;

  const { u, lc, isHost } = auth;
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '').trim();
  const peerId = String(body.peerId || '').trim();
  const room = getRoom(id);
  const now = Date.now();
  prunePeers(room);

  if (action === 'join') {
    if (!peerId) return jsonResponse({ error: 'Missing peerId' }, 400);
    const peer = {
      peerId,
      uid: u.id,
      name: u.name || u.email || 'Participant',
      role: u.role,
      isHost,
      mic: Boolean(body.mic),
      cam: Boolean(body.cam),
      screen: Boolean(body.screen),
      hand: false,
      joinedAt: now,
      lastSeen: now,
    };
    room.peers.set(peerId, peer);
    return jsonResponse({
      ok: true,
      peer,
      peers: Array.from(room.peers.values()),
      chat: room.chat.slice(-100),
      lastSeq: room.seq,
      status: lc.status,
    });
  }

  if (action === 'leave') {
    if (peerId) room.peers.delete(peerId);
    return jsonResponse({ ok: true });
  }

  if (action === 'state') {
    const p = room.peers.get(peerId);
    if (p) {
      if (body.mic !== undefined) p.mic = Boolean(body.mic);
      if (body.cam !== undefined) p.cam = Boolean(body.cam);
      if (body.screen !== undefined) p.screen = Boolean(body.screen);
      if (body.hand !== undefined) p.hand = Boolean(body.hand);
      p.lastSeen = now;
    }
    return jsonResponse({ ok: true });
  }

  if (action === 'signal') {
    const to = String(body.to || '').trim();
    const type = String(body.type || '').trim();
    if (!peerId || !to || !['offer', 'answer', 'candidate'].includes(type)) {
      return jsonResponse({ error: 'Invalid signal payload' }, 400);
    }
    room.seq += 1;
    room.signals.push({
      seq: room.seq,
      from: peerId,
      to,
      type,
      payload: body.payload,
      ts: now,
    });
    return jsonResponse({ ok: true, seq: room.seq });
  }

  if (action === 'chat') {
    const text = String(body.text || '').trim().slice(0, 1000);
    if (!text) return jsonResponse({ error: 'Empty message' }, 400);
    const msg = {
      id: randomUUID(),
      uid: u.id,
      name: u.name || u.email || 'User',
      role: u.role,
      isHost,
      text,
      ts: now,
    };
    room.chat.push(msg);
    return jsonResponse({ ok: true, message: msg });
  }

  if (action === 'mute_all') {
    if (!isHost) return jsonResponse({ error: 'Host only' }, 403);
    room.forceMutedAt = now;
    for (const p of room.peers.values()) {
      if (!p.isHost) p.mic = false;
    }
    return jsonResponse({ ok: true, forceMutedAt: now });
  }

  if (action === 'kick') {
    if (!isHost) return jsonResponse({ error: 'Host only' }, 403);
    const target = String(body.targetPeerId || '').trim();
    if (target) room.peers.delete(target);
    return jsonResponse({ ok: true });
  }

  if (action === 'start') {
    if (!isHost) return jsonResponse({ error: 'Host only' }, 403);
    await put('live_class', { ...lc, status: 'live', updatedAt: new Date().toISOString() });
    return jsonResponse({ ok: true, status: 'live' });
  }

  if (action === 'end') {
    if (!isHost) return jsonResponse({ error: 'Host only' }, 403);
    await put('live_class', { ...lc, status: 'ended', updatedAt: new Date().toISOString() });
    return jsonResponse({ ok: true, status: 'ended' });
  }

  return jsonResponse({ error: 'Unknown action' }, 400);
}
