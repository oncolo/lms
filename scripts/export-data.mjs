import {neon} from '@neondatabase/serverless';
import {writeFileSync} from 'node:fs';

const sql=neon('postgresql://neondb_owner:npg_okLyBUgcPX17@ep-bold-boat-boo19h37-pooler.c-11.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require');

const rows=await sql`SELECT id,type,json FROM docs ORDER BY type,id`;
console.log(`Exporting ${rows.length} records...`);
writeFileSync('scripts/backup.json',JSON.stringify(rows,null,2));
console.log(`Done! scripts/backup.json saved.`);
