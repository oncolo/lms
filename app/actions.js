'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {randomBytes} from 'node:crypto';
import nodemailer from 'nodemailer';
import {all,get,put,del,hash,save,queryOne,queryOneWhere} from '@/lib/db';
import {need,check,signIn,signOut} from '@/lib/auth';
import {state,enrolled,PASS} from '@/lib/course';
import {savePlatformSettings} from '@/lib/settings';
import {extractTextFromPdfBuffer,parseQuestionsFromText,splitPdfIntoLessons,generateQuestionsFromText} from '@/lib/pdf-quiz';
const v=(f,k)=>String(f.get(k)??'').trim();
const done=()=>revalidatePath('/','layout');

export async function register(f){
 const email=v(f,'email').toLowerCase(),pw=v(f,'password');
 if(!email||pw.length<8||(await all('user',{email})).length)redirect('/auth?e=register');
 await signIn(await put('user',{email,pass:hash(pw),role:'trainee',verified:false,name:v(f,'name'),phone:v(f,'phone'),type:v(f,'type'),org:v(f,'org'),team:v(f,'team')}));
 redirect('/dashboard');
}
export async function login(f){
 const q=v(f,'email').toLowerCase();
 const u=await queryOne('user','email',q);
 if(u?.lock>Date.now()||!u||!check(v(f,'password'),u.pass)){
  if(u){u.fails=(u.fails??0)+1;if(u.fails>=5){u.lock=Date.now()+9e5;u.fails=0}await put('user',u)}redirect('/auth?e=login')}
 await put('user',{...u,fails:0,lock:null});await signIn(u);
 if(['super','approver','instructor'].includes(u.role))redirect('/admin');
 redirect('/dashboard');
}
export async function adminLogin(f){
 const q=v(f,'email').toLowerCase(),pw=v(f,'password');
 const staffRoles={super:0,approver:1,instructor:2};
 let u=await queryOne('user','email',q);
 if(!u){
  const matches=(await all('user')).filter(r=>r.email?.split('@')[0]===q&&r.role in staffRoles);
  matches.sort((a,b)=>(staffRoles[a.role]??9)-(staffRoles[b.role]??9));
  u=matches[0];
 }
 if(u?.lock>Date.now()||!u||!check(pw,u.pass)||!['super','approver','instructor'].includes(u.role)){
  if(u){u.fails=(u.fails??0)+1;if(u.fails>=5){u.lock=Date.now()+9e5;u.fails=0}await put('user',u)}
  redirect('/admin?e=1')}
 await put('user',{...u,fails:0,lock:null});await signIn(u);redirect('/admin');
}
export async function createStaff(_prev,f){
 await need('super');
 const email=v(f,'email').toLowerCase(),pw=String(f.get('password')??''),name=v(f,'name'),phone=v(f,'phone'),role=v(f,'role');
 if(!name)return{ok:false,error:'Full name is required.'};
 if(!email||!email.includes('@'))return{ok:false,error:'Please enter a valid email address.'};
 if(pw.length<8)return{ok:false,error:'Password must be at least 8 characters.'};
 if(!['instructor','approver'].includes(role))return{ok:false,error:'Invalid staff role.'};
 if((await all('user',{email})).length)return{ok:false,error:'An account with that email already exists.'};
 await put('user',{email,name,phone,pass:hash(pw),role,verified:true,type:'staff',createdAt:new Date().toISOString()});
 done();
 return{ok:true,message:`${role==='instructor'?'Teacher':'Admin'} account created for ${email}. They can now sign in at /admin.`};
}
export async function addLiveClass(_prev,f){
 const u=await need('instructor');
 const course=v(f,'course'),title=v(f,'title'),when=v(f,'when'),status=v(f,'status')||'scheduled';
 const type=v(f,'type')||'external';
 if(!course||!title)return{ok:false,error:'Course and session title are required.'};
 let link=v(f,'link');
 if(type==='external'){
  if(!link)return{ok:false,error:'Meeting link is required for external meetings.'};
  if(!/^https:\/\//i.test(link))return{ok:false,error:'Meeting link must start with https://'}
 }
 const id=await import('node:crypto').then(m=>m.randomUUID());
 if(type==='builtin')link=`/meet/${id}`;
 await put('live_class',{id,course,title,when,link,type,status:['live','scheduled','ended'].includes(status)?status:'scheduled',note:v(f,'note'),hostId:u.id,hostName:u.name||u.email,createdAt:new Date().toISOString()});
 done();
 return{ok:true,message:'Live class session saved.'};
}
export async function setLiveClassStatus(f){
 await need('instructor');
 const id=v(f,'id'),status=v(f,'status');
 const lc=await get('live_class',id);
 if(lc&&['live','scheduled','ended'].includes(status))await put('live_class',{...lc,status});
 done();
}
export async function updateLiveClass(_prev,f){
 const u=await need('instructor');
 const id=v(f,'id');
 const lc=await get('live_class',id);
 if(!lc)return{ok:false,error:'Session not found.'};
 const title=v(f,'title'),when=v(f,'when'),type=v(f,'type')||lc.type;
 let link=v(f,'link')||lc.link;
 if(type==='external'&&link&&!/^https:\/\//i.test(link))return{ok:false,error:'Link must start with https://'};
 const thumb=await save(f.get('thumb'),u.id)||lc.thumb||'';
 await put('live_class',{...lc,title:title||lc.title,when:when||lc.when,type,link,thumb,note:v(f,'note')||lc.note});
 done();
 return{ok:true,message:'Session updated.'};
}
export async function deleteLiveClass(f){
 await need('instructor');
 const id=v(f,'id');
 if(id)await del(id);
 done();
}
export async function saveSettings(f){
 await need('super');
 await savePlatformSettings({
  platformName:v(f,'platformName')||'Universal LMS',
  subtitle:v(f,'subtitle')||'Universal Training & Business Consultancy',
  supportEmail:v(f,'supportEmail')||'universaltraining11@gmail.com',
  supportPhone:v(f,'supportPhone')||'09-33-88-44-00 / 09-11-97-23-93',
  headOffice:v(f,'headOffice')||'Sidist Killo, Yishak Building, 2nd Floor, Addis Ababa',
  defaultPriceEtb:Math.max(0,Number(v(f,'defaultPriceEtb')||2500)),
  passMark:Math.min(100,Math.max(1,Number(v(f,'passMark')||60))),
  testDurationMin:Math.max(5,Number(v(f,'testDurationMin')||30)),
  finalExamDurationMin:Math.max(10,Number(v(f,'finalExamDurationMin')||60)),
  allowSelfRegister:!!f.get('allowSelfRegister'),
 });
 done();
}
export async function updateProfile(_prev,f){
 const u=await need();
 const name=v(f,'name'),email=v(f,'email').toLowerCase(),phone=v(f,'phone');
 if(!name)return{ok:false,error:'Full name is required.'};
 if(!email)return{ok:false,error:'Email or username is required.'};
 if(email!==u.email){
  const clash=(await all('user',{email})).some(x=>x.id!==u.id);
  if(clash)return{ok:false,error:'That email/username is already in use.'};
 }
 await put('user',{...u,name,email,phone,updatedAt:new Date().toISOString()});
 done();
 return{ok:true,message:'Profile updated successfully.'};
}
export async function changePassword(_prev,f){
 const u=await need();
 const current=String(f.get('currentPassword')??'');
 const nextPw=String(f.get('newPassword')??'');
 const confirm=String(f.get('confirmPassword')??'');
 if(!current||!nextPw||!confirm)return{ok:false,error:'All password fields are required.'};
 if(!check(current,u.pass))return{ok:false,error:'Current password is incorrect.'};
 if(nextPw.length<8)return{ok:false,error:'New password must be at least 8 characters.'};
 if(nextPw!==confirm)return{ok:false,error:'New password and confirmation do not match.'};
 await put('user',{...u,pass:hash(nextPw),passwordChangedAt:new Date().toISOString()});
 done();
 return{ok:true,message:'Password changed successfully.'};
}
export async function importExamPdf(_prev,f){
 await need('instructor');
 const scope=v(f,'scope');
 const file=f.get('pdf');
 if(!scope)return{ok:false,error:'Please select a target exam or lesson quiz.'};
 if(!file||!file.size)return{ok:false,error:'Please upload a PDF file.'};
 try{
  const arrBuf=await file.arrayBuffer();
  const buf=Buffer.from(new Uint8Array(arrBuf));
  const rawText=await extractTextFromPdfBuffer(buf);
  const parsed=parseQuestionsFromText(rawText);
  if(!parsed.length)return{ok:false,error:'Could not detect multiple-choice questions in this PDF. Make sure questions are numbered (1. ...) with options (A. ... B. ...).'};
  for(const q of parsed){
   await put('question',{scope,text:q.text,options:q.options,answer:q.answer,source:'pdf-import',createdAt:new Date().toISOString()});
  }
  done();
  return{ok:true,message:`Imported ${parsed.length} question(s) from PDF into the exam bank.`};
 }catch(err){
  return{ok:false,error:err?.message||'Failed to parse PDF file.'};
 }
}

export async function importCoursePdf(_prev,f){
 await need('instructor');
 const courseId=v(f,'course');
 const file=f.get('pdf');
 const examScope=v(f,'examScope')||'1';
 if(!courseId)return{ok:false,error:'Please select a course.'};
 if(!file||!file.size)return{ok:false,error:'Please upload a PDF file.'};
 try{
  const arrBuf=await file.arrayBuffer();
  const buf=Buffer.from(new Uint8Array(arrBuf));
  const rawText=await extractTextFromPdfBuffer(buf);

  // 1. Split into lessons
  const lessonChunks=splitPdfIntoLessons(rawText);
  if(!lessonChunks.length)return{ok:false,error:'Could not split PDF into lessons. Try a PDF with clear chapter/section headings.'};

  let lessonsCreated=0;
  let questionsCreated=0;
  const questionsPerLesson=3;

  for(const chunk of lessonChunks){
   // Create lesson
   const lesson=await put('lesson',{
    course:courseId,
    module:Math.min(chunk.module,3),
    topic:chunk.topic,
    subTopic:'',
    title:chunk.title,
    order:chunk.order,
    video:'',
    material:'',
    docUrl:'',
    body:chunk.body.slice(0,4000),
    source:'pdf-import',
    createdAt:new Date().toISOString(),
   });
   lessonsCreated++;

   // 2. Generate quiz questions for this lesson
   const qs=generateQuestionsFromText(chunk.body,questionsPerLesson);
   for(const q of qs){
    await put('question',{scope:lesson.id,text:q.text,options:q.options,answer:q.answer,source:'pdf-auto',createdAt:new Date().toISOString()});
    questionsCreated++;
   }
  }

  // 3. Also try to parse explicit MCQ questions for the exam bank
  const explicitQs=parseQuestionsFromText(rawText);
  const scope=`${courseId}:${examScope}`;
  for(const q of explicitQs){
   await put('question',{scope,text:q.text,options:q.options,answer:q.answer,source:'pdf-import',createdAt:new Date().toISOString()});
   questionsCreated++;
  }

  done();
  return{ok:true,message:`✅ Created ${lessonsCreated} lesson(s) and ${questionsCreated} question(s) from PDF. ${explicitQs.length?`(${explicitQs.length} explicit MCQs added to exam bank)`:''}`.trim()};
 }catch(err){
  return{ok:false,error:err?.message||'Failed to process PDF.'};
 }
}
export async function submitPayment(f){
 const u=await need(),id=v(f,'id'),e=await get('enroll',id);
 if(!e||e.uid!==u.id)redirect('/dashboard');
 const uploaded=await save(f.get('receipt'),u.id);
 const receipt=uploaded||e.receipt||'';
 await put('enroll',{...e,status:'pending',payMethod:v(f,'method')||e.payMethod||'Receipt',txRef:v(f,'txRef')||e.txRef||'',amount:v(f,'amount')||e.amount||'',receipt,paidAt:new Date().toISOString().slice(0,10)});
 done();redirect('/dashboard');
}
export async function approveCertRequest(f){
 await need('super','approver');
 const id=v(f,'id'),action=v(f,'action');
 const req=await get('cert_req',id);
 if(!req)return;
 if(action==='approve'){
  const certId=req.uid+':cert:'+req.course;
  const legacyCertId=req.uid+req.course;
  let cert=(await get('cert',certId))||(await get('cert',req.uid+':'+req.course))||(await get('cert',legacyCertId));
  if(!cert){
   const serial='UNV-'+new Date().getFullYear()+'-'+randomBytes(5).toString('hex').toUpperCase();
   cert=await put('cert',{id:certId,serial,uid:req.uid,course:req.course,date:new Date().toISOString().slice(0,10),score:req.score});
  }
  await put('cert_req',{...req,status:'approved',serial:cert.serial,reviewedAt:new Date().toISOString()});
  const u=await get('user',req.uid);
  const c=await get('course',req.course);
  const msg=`Congratulations ${u?.name}! Your certificate for ${c?.title} has been issued. Download it at ${process.env.APP_URL}/dashboard`;
  try{
   if(process.env.SMTP_URL&&u?.email)await nodemailer.createTransport(process.env.SMTP_URL).sendMail({to:u.email,from:'universaltraining11@gmail.com',subject:'Certificate Issued',text:msg});
   if(process.env.SMS_WEBHOOK_URL&&u?.phone)await fetch(process.env.SMS_WEBHOOK_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:u.phone,message:msg})});
  }catch(err){console.error('notify failed',err.message)}
 }else{
  await put('cert_req',{...req,status:'rejected',reviewedAt:new Date().toISOString()});
 }
 done();
}

export async function logout(){await signOut();redirect('/')}

export async function enroll(f){
 const u=await need(),c=await get('course',v(f,'course'));
 if(!c?.published)redirect('/dashboard');
 const eid=u.id+':'+c.id;
 if(!(await get('enroll',eid)))await put('enroll',{id:eid,uid:u.id,course:c.id,status:'pending'});
 redirect('/dashboard');
}
export async function approve(f){
 const reviewer=await need('approver');const e=await get('enroll',v(f,'id'));if(!e)return;
 const ok=v(f,'do')==='approved';
 const note=v(f,'note');
 await put('enroll',{...e,status:ok?'approved':'rejected',adminNote:note||e.adminNote||'',reviewedBy:reviewer.name||reviewer.email,reviewedAt:new Date().toISOString().slice(0,10)});
 const u=await get('user',e.uid);if(u)await put('user',{...u,verified:u.verified||ok});
 if(ok&&u){const c=await get('course',e.course);const courseTitle=c?.title||e.courseTitle||e.course||'Your course';const msg=`Welcome ${u.name}. ${courseTitle} is unlocked. Sign in with ${u.email} at ${process.env.APP_URL}/auth`;
  try{if(process.env.SMTP_URL)await nodemailer.createTransport(process.env.SMTP_URL).sendMail({to:u.email,from:'universaltraining11@gmail.com',subject:'Course access',text:msg});
   if(process.env.SMS_WEBHOOK_URL&&u.phone)await fetch(process.env.SMS_WEBHOOK_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({to:u.phone,message:msg})});
  }catch(err){console.error('notify failed',err.message)}}
 done();
}
export async function setRole(f){
 await need('super');const u=await get('user',v(f,'id')),role=v(f,'role');
 if(u&&u.role!=='super'&&['trainee','instructor','approver'].includes(role))await put('user',{...u,role});
 done();
}

async function access(id){
 const u=await need(),l=await get('lesson',id);
 if(!l)redirect('/dashboard');
 const eid=u.id+':'+l.course;
 const enroll=(await get('enroll',eid))||(await get('enroll',u.id+l.course));
 if(enroll?.status!=='approved')redirect('/dashboard');
 const pid=u.id+':'+id;
 return{u,l,pid};
}
export async function watched(id){
 const{u,l,pid}=await access(id);
 const existing=await get('progress',pid)||(await get('progress',u.id+id));
 await put('progress',{...existing,id:pid,uid:u.id,course:l.course,lesson:id,watched:true});
 done();
}
export async function quiz(f){
 const{u,l,pid}=await access(v(f,'lesson'));
 const p=(await get('progress',pid))||(await get('progress',u.id+l.id));
 if(l.video&&!p?.watched)redirect(`/learn/${l.course}?l=${l.id}&m=watch`);
 const qs=await all('question',{scope:l.id});if(!qs.length)return;
 const score=Math.round(100*qs.filter(x=>v(f,x.id)===String(x.answer)).length/qs.length);
 await put('progress',{...p,id:pid,uid:u.id,course:l.course,lesson:l.id,passed:p?.passed||score>=PASS});
 redirect(`/learn/${l.course}?l=${l.id}&m=${score}`);
}
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
export async function startExam(f){
 const u=await need(),course=v(f,'course'),k=+v(f,'k');
 if(!(await enrolled(u.id,course)))redirect('/dashboard');
 // batch fetch instead of state() doing 3 separate calls
 const [ls,progress,attempts]=await Promise.all([
  all('lesson',{course}),
  all('progress',{uid:u.id,course}),
  all('attempt',{uid:u.id,course}),
 ]);
 const {computeCourseState}=await import('@/lib/course');
 const st=computeCourseState({ls,progress,attempts});
 if(!st.unlocked(k))redirect('/dashboard');
 let a=(await all('attempt',{uid:u.id,course,k})).find(x=>x.score==null&&x.end>Date.now());
 if(!a){const qs=shuffle(await all('question',{scope:`${course}:${k}`})).slice(0,k===4?40:20);if(!qs.length)redirect(`/learn/${course}?m=empty`);
  const now=Date.now(),expiresAt=now+(k===4?60:30)*6e4;
  a=await put('attempt',{uid:u.id,course,k,ids:qs.map(x=>x.id),startedAt:now,expiresAt,end:expiresAt,submittedAt:null})}
 redirect(`/exam/${a.id}`);
}
export async function submitExam(f){
 const u=await need(),a=await get('attempt',v(f,'id'));if(!a||a.uid!==u.id||a.score!=null)redirect('/dashboard');
 const now=Date.now(),expiresAt=a.expiresAt??a.end;
 const late=now>expiresAt+15000;
 const questions=await Promise.all(a.ids.map(i=>get('question',i)));
 a.score=late?0:Math.round(100*a.ids.filter((i,index)=>v(f,i)===String(questions[index]?.answer)).length/a.ids.length);
 a.timedOut=late;a.submittedAt=now;
 await put('attempt',a);
 // batch fetch for state check
 const [ls,progress,attempts]=await Promise.all([
  all('lesson',{course:a.course}),
  all('progress',{uid:u.id,course:a.course}),
  all('attempt',{uid:u.id,course:a.course}),
 ]);
 const {computeCourseState}=await import('@/lib/course');
 const s=computeCourseState({ls,progress,attempts});
 if(s.complete){
  const reqId=u.id+':cert-req:'+a.course;
  if(!(await get('cert_req',reqId))){
   await put('cert_req',{id:reqId,uid:u.id,course:a.course,score:s.total,status:'pending',requestedAt:new Date().toISOString()});
  }
  redirect(`/complete/${a.course}?s=${a.score}`);
 }
 redirect(`/learn/${a.course}?s=${a.score}`);
}

export async function addCourse(f){const u=await need('instructor');const thumb=await save(f.get('thumb'),u.id);await put('course',{title:v(f,'title'),kind:v(f,'kind')||'training',price:Number(v(f,'price')||0),emi:!!f.get('emi'),published:!!f.get('published'),thumb,createdAt:new Date().toISOString()});done()}
export async function updateCourse(f){const u=await need('instructor');const id=v(f,'id');const c=await get('course',id);if(!c)return{ok:false,error:'Course not found.'};const rawPrice=v(f,'price');const thumb=(await save(f.get('thumb'),u.id))||c.thumb||'';const updated={...c,title:v(f,'title')||c.title,kind:v(f,'kind')||c.kind,price:rawPrice===''?Number(c.price||0):Number(rawPrice),emi:!!f.get('emi'),published:!!f.get('published'),thumb,updatedAt:new Date().toISOString()};await put('course',updated);done();return{ok:true,message:`Updated "${updated.title}".`}}
export async function deleteCourse(f){await need('super');const id=v(f,'id');if(!id)return{ok:false,error:'Missing course id.'};const c=await get('course',id);if(!c)return{ok:false,error:'Course not found.'};const lessons=await all('lesson',{course:id});const lessonIds=new Set(lessons.map(l=>l.id));const examScopes=new Set([1,2,3,4].map(k=>`${id}:${k}`));const qs=await all('question');for(const q of qs){if(lessonIds.has(q.scope)||examScopes.has(q.scope))await del(q.id)}for(const l of lessons){await del(l.id)}const lives=await all('live_class',{course:id});for(const lc of lives){await del(lc.id)}await del(id);done();return{ok:true,message:`Deleted "${c.title}" and its lessons/questions.`}}
export async function deleteLesson(f){await need('instructor');const id=v(f,'id');if(!id)return{ok:false,error:'Missing lesson id.'};const qs=await all('question',{scope:id});for(const q of qs){await del(q.id)}await del(id);done();return{ok:true,message:'Lesson deleted.'}}
export async function publish(f){await need('instructor');const c=await get('course',v(f,'id'));if(c)await put('course',{...c,published:!c.published});done()}
export async function addLesson(f){const u=await need('instructor');const video=(await save(f.get('video'),u.id))||v(f,'videoUrl');await put('lesson',{course:v(f,'course'),module:+v(f,'module'),topic:v(f,'topic'),subTopic:v(f,'subTopic'),title:v(f,'title'),order:+v(f,'order'),video,material:await save(f.get('material'),u.id),docUrl:v(f,'docUrl')||''});done()}
export async function addQuestion(f){await need('instructor');const options=v(f,'options').split('\n').map(s=>s.trim()).filter(Boolean),answer=+v(f,'answer')-1;
 if(options[answer])await put('question',{scope:v(f,'scope'),text:v(f,'text'),options,answer});done()}
export async function updateQuestion(_prev,f){
 await need('instructor');
 const q=await get('question',v(f,'id'));
 if(!q)return{ok:false,error:'Not found'};
 const options=v(f,'options').split('\n').map(s=>s.trim()).filter(Boolean);
 const answer=+v(f,'answer')-1;
 if(!options[answer])return{ok:false,error:'Correct option number is out of range.'};
 await put('question',{...q,text:v(f,'text'),options,answer});
 done();return{ok:true};
}
export async function deleteQuestion(f){
 await need('instructor');
 const id=v(f,'id');if(id)await del(id);
 done();
}

export async function requestCert(f){
 const u=await need();
 const courseId=v(f,'course');
 if(!courseId)return;
 if(!(await enrolled(u.id,courseId)))redirect('/dashboard');
 const s=await state(u.id,courseId);
 if(!s.complete)return;
 const existing=(await get('cert',u.id+':cert:'+courseId))||(await get('cert',u.id+':'+courseId))||(await get('cert',u.id+courseId));
 if(existing)return;
 const reqId=u.id+':cert-req:'+courseId;
 if(await get('cert_req',reqId))return;
 await put('cert_req',{id:reqId,uid:u.id,course:courseId,score:s.total,status:'pending',requestedAt:new Date().toISOString()});
 done();
}
export async function consult(f){const u=await need();await put('consult',{uid:u.id,service:v(f,'service'),details:v(f,'details'),when:v(f,'when'),doc:await save(f.get('doc'),u.id),status:'submitted'});done()}
export async function advise(f){const s=await need('instructor');const c=await get('consult',v(f,'id'));
 await put('consult',{...c,status:v(f,'status'),link:v(f,'link'),when:v(f,'when'),note:v(f,'note'),deliverable:await save(f.get('file'),s.id)||c.deliverable});done()}
