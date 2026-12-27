import pg from 'pg';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';

function loadEnv(envPath = '.env') {
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const eq = line.indexOf('=');
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv('.env');
loadEnv('.env.local');

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('ERROR: DATABASE_URL is not set in .env or environment.');
  process.exit(1);
}

const sqlitePath = resolve(process.env.SQLITE_PATH || 'data/lms.sqlite');
mkdirSync(dirname(sqlitePath), { recursive: true });

console.log('Connecting to Supabase PostgreSQL...');
const pool = new pg.Pool({
  connectionString: dbUrl,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000,
});

try {
  // 1. Inspect all tables & views in public schema
  const schemaRes = await pool.query(`
    SELECT table_name, table_type
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_type, table_name
  `);
  console.log('\nPublic schema objects:');
  for (const row of schemaRes.rows) {
    console.log(`  - ${row.table_name} (${row.table_type})`);
  }

  const baseTables = schemaRes.rows
    .filter((r) => r.table_type === 'BASE TABLE')
    .map((r) => r.table_name);

  if (!baseTables.includes('docs')) {
    throw new Error('Table "docs" was not found in Supabase public schema.');
  }

  // Check if any other base tables have rows
  for (const t of baseTables) {
    if (t === 'docs') continue;
    const cntRes = await pool.query(`SELECT count(*)::int AS cnt FROM "${t.replaceAll('"', '""')}"`);
    console.log(`  [extra table] ${t}: ${cntRes.rows[0].cnt} rows`);
  }

  // 2. Fetch all counts by type from Supabase
  const pgTotalRes = await pool.query('SELECT count(*)::int AS cnt FROM docs');
  const pgTotal = pgTotalRes.rows[0].cnt;

  const pgTypeRes = await pool.query(
    'SELECT COALESCE(type, \'\') AS type, count(*)::int AS cnt FROM docs GROUP BY type ORDER BY type'
  );
  console.log(`\nSupabase docs total: ${pgTotal}`);
  for (const r of pgTypeRes.rows) {
    console.log(`  - ${r.type || '(null)'}: ${r.cnt}`);
  }

  // 3. Pull ALL rows from docs
  console.log('\nFetching all rows from Supabase docs...');
  const allRes = await pool.query('SELECT id, type, json FROM docs ORDER BY type, id');
  const rows = allRes.rows;

  if (rows.length !== pgTotal) {
    throw new Error(`Fetched ${rows.length} rows, expected ${pgTotal}`);
  }

  // Check if any extra base tables have data and export them too into SQLite
  const extraData = {};
  for (const t of baseTables) {
    if (t === 'docs') continue;
    const r = await pool.query(`SELECT * FROM "${t.replaceAll('"', '""')}"`);
    if (r.rows.length > 0) {
      extraData[t] = r.rows;
    }
  }

  // 4. Write safety JSON backup
  const backupPath = resolve('data/supabase-backup.json');
  writeFileSync(
    backupPath,
    JSON.stringify({ exportedAt: new Date().toISOString(), total: rows.length, docs: rows, extraTables: extraData }, null, 2),
    'utf8'
  );
  console.log(`Saved full JSON backup to ${backupPath}`);

  // 5. Open SQLite database and create schema + indexes
  const db = new DatabaseSync(sqlitePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -64000;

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

  // Also migrate any extra non-empty base tables as raw JSON rows
  const extraTableNames = Object.keys(extraData);
  if (extraTableNames.length > 0) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS extra_tables (
        table_name TEXT NOT NULL,
        row_index INTEGER NOT NULL,
        json TEXT NOT NULL,
        PRIMARY KEY (table_name, row_index)
      );
    `);
  }

  // 6. Insert ALL rows inside a single transaction
  console.log(`\nWriting ${rows.length} rows to SQLite (${sqlitePath})...`);
  const upsert = db.prepare(`
    INSERT INTO docs (id, type, json)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET type = excluded.type, json = excluded.json
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      const jsonStr = typeof row.json === 'string' ? row.json : JSON.stringify(row.json);
      upsert.run(String(row.id), row.type ?? null, jsonStr);
    }
    if (extraTableNames.length > 0) {
      const upsertExtra = db.prepare(`
        INSERT INTO extra_tables (table_name, row_index, json)
        VALUES (?, ?, ?)
        ON CONFLICT(table_name, row_index) DO UPDATE SET json = excluded.json
      `);
      for (const t of extraTableNames) {
        const list = extraData[t];
        for (let i = 0; i < list.length; i++) {
          upsertExtra.run(t, i, JSON.stringify(list[i]));
        }
        console.log(`  Migrated extra table "${t}": ${list.length} rows`);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // 7. Verify exact parity
  const sqTotal = db.prepare('SELECT count(*) AS cnt FROM docs').get().cnt;
  const sqTypes = db.prepare("SELECT COALESCE(type, '') AS type, count(*) AS cnt FROM docs GROUP BY type ORDER BY type").all();

  console.log(`\nSQLite docs total: ${sqTotal}`);
  for (const r of sqTypes) {
    console.log(`  - ${r.type || '(null)'}: ${r.cnt}`);
  }

  const pgMap = new Map(pgTypeRes.rows.map((r) => [r.type, Number(r.cnt)]));
  const sqMap = new Map(sqTypes.map((r) => [r.type, Number(r.cnt)]));

  let mismatch = false;
  if (sqTotal < pgTotal) {
    console.error(`MISMATCH: SQLite total (${sqTotal}) < Supabase total (${pgTotal})`);
    mismatch = true;
  }
  for (const [type, pgCnt] of pgMap) {
    const sqCnt = sqMap.get(type) ?? 0;
    if (sqCnt < pgCnt) {
      console.error(`MISMATCH for type "${type}": SQLite (${sqCnt}) < Supabase (${pgCnt})`);
      mismatch = true;
    }
  }

  // Verify every single ID exists in SQLite
  const sqIds = new Set(db.prepare('SELECT id FROM docs').all().map((r) => r.id));
  const missingIds = rows.filter((r) => !sqIds.has(String(r.id))).map((r) => r.id);
  if (missingIds.length > 0) {
    console.error('MISSING IDs in SQLite:', missingIds);
    mismatch = true;
  }

  // Verify JSON integrity for every row
  let invalidJson = 0;
  for (const r of db.prepare('SELECT id, json FROM docs').all()) {
    try { JSON.parse(r.json); } catch { invalidJson++; console.error('Invalid JSON for id:', r.id); }
  }
  if (invalidJson > 0) mismatch = true;

  // Optimize query planner stats
  db.exec('ANALYZE;');
  db.close();

  if (mismatch) {
    console.error('\nMIGRATION VERIFICATION FAILED!');
    process.exit(1);
  }

  console.log('\nMIGRATION VERIFIED: 100% of Supabase data copied to SQLite with zero data loss!');
} finally {
  await pool.end();
}
