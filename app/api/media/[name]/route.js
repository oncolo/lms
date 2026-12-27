import { createReadStream, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { resolve, sep } from 'node:path';
import { get } from '@/lib/db';
import { checkOriginAllowed, jsonResponse, verifyMediaToken } from '@/lib/security';

const UPLOAD_ROOT = resolve('data/uploads');
const MIME = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

export async function GET(req, { params }) {
  if (!checkOriginAllowed(req)) {
    return jsonResponse({ error: 'Origin/Referer not allowed for protected media' }, 403);
  }

  const { name } = await params;
  const { searchParams } = new URL(req.url);
  const uid = searchParams.get('uid') || '';
  const lid = searchParams.get('lid') || '';
  const exp = searchParams.get('exp') || '';
  const token = searchParams.get('token') || '';

  const check = verifyMediaToken({ fileName: name, userId: uid, lessonId: lid, exp, token });
  if (!check.valid) {
    return jsonResponse({ error: `Invalid or expired media token (${check.reason})` }, 403);
  }

  const file = await get('file', name);
  if (!file) return jsonResponse({ error: 'File not found' }, 404);

  const filePath = resolve(UPLOAD_ROOT, name);
  if (!filePath.startsWith(UPLOAD_ROOT + sep) || name.includes('..') || name.includes('/') || name.includes('\\') || !existsSync(filePath)) {
    return jsonResponse({ error: 'File unavailable' }, 404);
  }

  const size = statSync(filePath).size;
  const range = req.headers.get('range')?.match(/bytes=(\d+)-(\d*)/);
  const start = range ? Number(range[1]) : 0;
  const end = range && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  }

  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const contentType = MIME[ext] ?? 'application/octet-stream';

  return new Response(Readable.toWeb(createReadStream(filePath, { start, end })), {
    status: range ? 206 : 200,
    headers: {
      'content-type': contentType,
      'content-length': String(end - start + 1),
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-store, max-age=0',
      'x-content-type-options': 'nosniff',
      ...(range ? { 'content-range': `bytes ${start}-${end}/${size}` } : {}),
    },
  });
}
