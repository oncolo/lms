import {existsSync,createReadStream,statSync,openSync,readSync,closeSync} from 'node:fs';
import {Readable} from 'node:stream';
import {all,get} from '@/lib/db';
import {user} from '@/lib/auth';
import {enrolled,state} from '@/lib/course';

const MIME={mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',mov:'video/quicktime',mkv:'video/x-matroska',avi:'video/x-msvideo',ogv:'video/ogg',pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',bin:'application/octet-stream'};

function sniffMime(buf,fallback){
  if(!buf||buf.length<4)return fallback;
  if(buf[0]===0x89&&buf[1]===0x50&&buf[2]===0x4E&&buf[3]===0x47)return 'image/png';
  if(buf[0]===0xFF&&buf[1]===0xD8&&buf[2]===0xFF)return 'image/jpeg';
  if(buf[0]===0x47&&buf[1]===0x49&&buf[2]===0x46&&buf[3]===0x38)return 'image/gif';
  if(buf[0]===0x25&&buf[1]===0x50&&buf[2]===0x44&&buf[3]===0x46)return 'application/pdf';
  if(buf.length>=12&&buf.subarray(0,4).toString('ascii')==='RIFF'&&buf.subarray(8,12).toString('ascii')==='WEBP')return 'image/webp';
  return fallback;
}

export async function GET(req,{params}){
  const{name}=await params;
  const u=await user();
  const file=await get('file',name);
  if(!u||!file)return new Response(null,{status:404});

  // Access control
  let ok=['super','instructor'].includes(u.role);
  if(!ok&&u.role==='approver')ok=(await all('enroll')).some(e=>e.receipt===name);
  if(!ok){
    const l=(await all('lesson')).find(x=>x.video===name||x.material===name);
    if(l){
      const[isEnrolled,s]=await Promise.all([enrolled(u.id,l.course),state(u.id,l.course)]);
      ok=isEnrolled&&s.list.some(x=>x.id===l.id&&x.open);
    }else{
      ok=file.owner===u.id||(await all('consult',{uid:u.id})).some(c=>c.deliverable===name);
    }
  }
  if(!ok)return new Response(null,{status:403});

  const ext=name.split('.').pop()?.toLowerCase()??'';
  const type=MIME[ext]??'application/octet-stream';

  // DB fallback (production: no filesystem)
  if(file.data){
    const buf=Buffer.from(file.data,'base64');
    const detected=sniffMime(buf,file.mime||type);
    return new Response(buf,{status:200,headers:{'content-type':detected,'content-length':String(buf.length),'content-disposition':'inline','x-content-type-options':'nosniff','cache-control':'private, no-store'}});
  }

  // Local filesystem
  const path='data/uploads/'+name;
  if(!existsSync(path))return new Response(null,{status:404});
  const size=statSync(path).size;
  let detected=type;
  try{
    const fd=openSync(path,'r');
    const head=Buffer.alloc(16);
    readSync(fd,head,0,16,0);
    closeSync(fd);
    detected=sniffMime(head,type);
  }catch{}
  const r=req.headers.get('range')?.match(/bytes=(\d+)-(\d*)/);
  const start=r?+r[1]:0;
  const end=r&&r[2]?Math.min(+r[2],size-1):size-1;
  if(start>end)return new Response(null,{status:416});
  return new Response(Readable.toWeb(createReadStream(path,{start,end})),{
    status:r?206:200,
    headers:{'content-type':detected,'content-disposition':'inline','content-length':String(end-start+1),'accept-ranges':'bytes','x-content-type-options':'nosniff','cache-control':'private, max-age=300',...(r&&{'content-range':`bytes ${start}-${end}/${size}`})},
  });
}
