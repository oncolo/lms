import pg from 'pg';
import {readFileSync} from 'node:fs';

const {Pool}=pg;
const pool=new Pool({connectionString:'postgresql://postgres.jmequwthuggsllfzamlg:oncolooysaolo26%40@aws-0-eu-west-2.pooler.supabase.com:6543/postgres',ssl:{rejectUnauthorized:false}});
const sql=async(q,...v)=>{const r=await pool.query(q,...v);return r.rows;};

await sql(`CREATE TABLE IF NOT EXISTS docs(id TEXT PRIMARY KEY,type TEXT,json JSONB NOT NULL)`);
await sql(`CREATE INDEX IF NOT EXISTS docs_type_idx ON docs(type)`);
await sql(`CREATE INDEX IF NOT EXISTS docs_json_gin ON docs USING GIN(json)`);
await sql(`CREATE INDEX IF NOT EXISTS docs_type_email ON docs((json->>'email')) WHERE type='user'`);

const rows=JSON.parse(readFileSync('scripts/backup.json','utf8'));
console.log(`Importing ${rows.length} records...`);

let ok=0,fail=0;
for(const r of rows){
  try{
    await sql(`INSERT INTO docs(id,type,json) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET type=EXCLUDED.type,json=EXCLUDED.json`,[r.id,r.type,r.json]);
    ok++;
    if(ok%100===0)console.log(`${ok}/${rows.length}...`);
  }catch(e){
    console.error(`Failed: ${r.id}`,e.message);
    fail++;
  }
}
await pool.end();
console.log(`Done! ${ok} imported, ${fail} failed.`);
