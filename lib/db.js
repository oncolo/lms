import { DatabaseSync } from 'node:sqlite';
import { writeFileSync, createWriteStream, mkdirSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { resolve, join, dirname } from 'node:path';
import { randomUUID, scryptSync, randomBytes } from 'node:crypto';

// Single shared SQLite connection across Next.js route bundles / HMR
const DB_KEY = Symbol.for('universal.lms.sqlite');
const DB_PATH = resolve(process.env.SQLITE_PATH || 'data/lms.sqlite');

function getDb() {
  if (!globalThis[DB_KEY]) {
    mkdirSync(dirname(DB_PATH), { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA temp_store = MEMORY;
      PRAGMA cache_size = -64000;
      PRAGMA mmap_size = 268435456;

      CREATE TABLE IF NOT EXISTS docs (
        id TEXT PRIMARY KEY,
        type TEXT,
        json TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS docs_type_idx ON docs(type);
      CREATE INDEX IF NOT EXISTS docs_type_email_idx ON docs(type, json_extract(json, '$.email'));
      CREATE INDEX IF NOT EXISTS docs_type_role_idx ON docs(type, json_extract(json, '$.role'));
      CREATE INDEX IF NOT EXISTS docs_type_course_idx ON docs(type, json_extract(json, '$.course'));
      CREATE INDEX IF NOT EXISTS docs_type_uid_idx ON docs(type, json_extract(json, '$.uid'));
      CREATE INDEX IF NOT EXISTS docs_type_serial_idx ON docs(type, json_extract(json, '$.serial'));
      CREATE INDEX IF NOT EXISTS docs_type_status_idx ON docs(type, json_extract(json, '$.status'));
    `);

    const stmts = {
      getById: db.prepare('SELECT type, json FROM docs WHERE id = ? LIMIT 1'),
      getTypeById: db.prepare('SELECT type FROM docs WHERE id = ? LIMIT 1'),
      getByType: db.prepare('SELECT json FROM docs WHERE type = ?'),
      upsert: db.prepare(`
        INSERT INTO docs (id, type, json)
        VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET type = excluded.type, json = excluded.json
      `),
      delById: db.prepare('DELETE FROM docs WHERE id = ?'),
      hasSuper: db.prepare("SELECT id FROM docs WHERE type = 'user' AND json_extract(json, '$.role') = 'super' LIMIT 1"),
      hasCourse: db.prepare("SELECT id FROM docs WHERE type = 'course' LIMIT 1"),
      byField: new Map(),
    };

    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: pw } = process.env;
    if (email && pw && !stmts.hasSuper.get()) {
      const admin = { id: 'super', name: 'Super Admin', email, pass: hash(pw), role: 'super', verified: true };
      stmts.upsert.run(admin.id, 'user', JSON.stringify(admin));
    }

    if (!stmts.hasCourse.get()) {
      for (const [title, kind, i] of [
        ['Accounting', 'training', 0],
        ['Data Analytics', 'training', 1],
        ['Project Management', 'training', 2],
        ['Leadership', 'training', 3],
        ['Business Consultancy', 'consultancy', 4],
      ]) {
        const c = { id: 'c' + i, title, kind, emi: kind === 'training', published: false };
        stmts.upsert.run(c.id, 'course', JSON.stringify(c));
      }
    }

    globalThis[DB_KEY] = { db, stmts };
  }
  return globalThis[DB_KEY];
}

// Fast in-memory cache layer invalidated immediately on writes
const _cache = new Map();
const _cacheTTL = new Map();
const CACHE_MS = 15_000;
function cacheGet(k) {
  if (_cacheTTL.get(k) > Date.now()) return _cache.get(k);
  _cache.delete(k);
  _cacheTTL.delete(k);
  return undefined;
}
function cacheSet(k, v) {
  _cache.set(k, v);
  _cacheTTL.set(k, Date.now() + CACHE_MS);
}
function cacheInvalidate(t) {
  for (const k of _cache.keys()) {
    if (k === t || k.startsWith(t + ':')) {
      _cache.delete(k);
      _cacheTTL.delete(k);
    }
  }
}

export async function all(t, f = {}) {
  const { stmts } = getDb();
  const ck = 'all:' + t;
  let rows = cacheGet(ck);
  if (!rows) {
    rows = stmts.getByType.all(t).map((r) => JSON.parse(r.json));
    cacheSet(ck, rows);
  }
  const entries = Object.entries(f);
  if (!entries.length) return rows;
  return rows.filter((d) => entries.every(([k, v]) => d[k] === v));
}

export async function getMany(types = []) {
  const { db } = getDb();
  const out = {};
  for (const t of types) out[t] = [];
  if (!types.length) return out;
  const placeholders = types.map(() => '?').join(',');
  const rows = db.prepare(`SELECT type, json FROM docs WHERE type IN (${placeholders})`).all(...types);
  for (const r of rows) {
    if (!out[r.type]) out[r.type] = [];
    out[r.type].push(JSON.parse(r.json));
  }
  for (const t of types) cacheSet('all:' + t, out[t]);
  return out;
}

// Direct PK lookup — O(1), enforces matching type to prevent cross-type ID collisions
export async function get(t, id) {
  if (!id) return undefined;
  const { stmts } = getDb();
  const ck = 'get:' + id;
  let rec = cacheGet(ck);
  if (rec === undefined) {
    const row = stmts.getById.get(id);
    rec = row ? { type: row.type, val: JSON.parse(row.json) } : null;
    cacheSet(ck, rec);
  }
  if (!rec) return undefined;
  if (t && rec.type !== t) return undefined;
  return rec.val || undefined;
}

// Allowed field whitelist — prevents JSON path injection
const ALLOWED_FIELDS = new Set(['email', 'role', 'course', 'uid', 'lesson', 'scope', 'status', 'serial']);

// JSON field lookup — uses SQLite expression index
export async function queryOne(t, field, value) {
  const { db, stmts } = getDb();
  if (!ALLOWED_FIELDS.has(field)) throw new Error('Invalid field: ' + field);
  const cached = cacheGet('all:' + t);
  if (cached) return cached.find((d) => d[field] === value);
  let stmt = stmts.byField.get(field);
  if (!stmt) {
    stmt = db.prepare(`SELECT json FROM docs WHERE type = ? AND json_extract(json, '$.${field}') = ? LIMIT 1`);
    stmts.byField.set(field, stmt);
  }
  const row = stmt.get(t, value);
  return row ? JSON.parse(row.json) : undefined;
}

export async function queryOneWhere(t, predicate) {
  const rows = await all(t);
  return rows.find(predicate);
}

export async function put(t, d) {
  const { stmts } = getDb();
  d.id ??= randomUUID();
  stmts.upsert.run(d.id, t, JSON.stringify(d));
  cacheInvalidate('all:' + t);
  _cache.delete('get:' + d.id);
  _cacheTTL.delete('get:' + d.id);
  return d;
}

export async function del(id) {
  if (!id) return;
  const { stmts } = getDb();
  const existing = stmts.getTypeById.get(id);
  stmts.delById.run(id);
  if (existing?.type) cacheInvalidate('all:' + existing.type);
  _cache.delete('get:' + id);
  _cacheTTL.delete('get:' + id);
}

// N=2^14 (16384) — fast and secure for server-side hashing
export const hash = (p, s = randomBytes(16).toString('hex')) => s + ':' + scryptSync(p, s, 32, { N: 16384 }).toString('hex');
export const check = (p, h) => {
  if (!h || !h.includes(':')) return false;
  const [s, k] = h.split(':');
  try {
    if (scryptSync(p, s, 32, { N: 16384 }).toString('hex') === k) return true;
  } catch {}
  return scryptSync(p, s, 32).toString('hex') === k;
};

export async function save(file, owner) {
  if (!file?.size) return '';
  const ext = (file.name || '').match(/\.(mp4|webm|mov|m4v|mkv|avi|ogv|pdf|docx|pptx|xlsx|zip|png|jpe?g|webp|gif)$/i)?.[0].toLowerCase() ?? '.bin';
  const name = randomUUID() + ext;
  try {
    mkdirSync('data/uploads', { recursive: true });
    const uploadDir = resolve('data/uploads');
    const dest = join(uploadDir, name);
    if (!dest.startsWith(uploadDir)) throw new Error('Path traversal detected');
    if (typeof file.stream === 'function') {
      await pipeline(Readable.fromWeb(file.stream()), createWriteStream(dest));
    } else {
      const buf = Buffer.from(await file.arrayBuffer());
      writeFileSync(dest, buf);
    }
    const size = statSync(dest).size;
    await put('file', { id: name, owner, size });
    return name;
  } catch (e) {
    if (e.message === 'Path traversal detected') throw e;
    const buf = Buffer.from(await file.arrayBuffer());
    await put('file', { id: name, owner, data: buf.toString('base64'), mime: file.type || 'application/octet-stream', size: file.size });
    return name;
  }
}
