import { createWriteStream, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { resolve, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { put } from '@/lib/db';
import { apiUser, hasRole } from '@/lib/auth';
import { jsonResponse } from '@/lib/security';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ALLOWED_EXT = /\.(mp4|webm|mov|m4v|mkv|avi|ogv|pdf|docx|pptx|xlsx|zip|png|jpe?g|webp|gif)$/i;

export async function POST(req) {
  const u = await apiUser();
  if (!u) return jsonResponse({ error: 'Authentication required' }, 401);
  if (!hasRole(u, 'instructor')) return jsonResponse({ error: 'Instructor role required' }, 403);

  const url = new URL(req.url);
  const origName = String(url.searchParams.get('name') || 'upload.bin').trim();
  const ext = origName.match(ALLOWED_EXT)?.[0]?.toLowerCase() ?? '.bin';
  const name = randomUUID() + ext;

  if (!req.body) {
    return jsonResponse({ error: 'Empty upload body' }, 400);
  }

  const uploadDir = resolve('data/uploads');
  mkdirSync(uploadDir, { recursive: true });
  const dest = join(uploadDir, name);
  if (!dest.startsWith(uploadDir)) {
    return jsonResponse({ error: 'Invalid upload path' }, 400);
  }

  try {
    await pipeline(Readable.fromWeb(req.body), createWriteStream(dest));
    const size = statSync(dest).size;
    if (!size) {
      try { unlinkSync(dest); } catch {}
      return jsonResponse({ error: 'Uploaded file was empty' }, 400);
    }
    await put('file', { id: name, owner: u.id, size, origName });
    return jsonResponse({ name, size }, 201);
  } catch (err) {
    try { unlinkSync(dest); } catch {}
    console.error('Stream upload failed:', err);
    return jsonResponse({ error: err?.message || 'Upload failed' }, 500);
  }
}
