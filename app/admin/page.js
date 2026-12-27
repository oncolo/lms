import {user} from '@/lib/auth';
import {getMany} from '@/lib/db';
import {computeCourseState} from '@/lib/course';
import {DEFAULT_SETTINGS,SETTINGS_ID} from '@/lib/settings';
import {getSantimPayConfig} from '@/lib/santimpay';
import AdminShell from './AdminShell';
import {adminLogin} from '../actions';

export const dynamic='force-dynamic';

export default async function AdminPage({searchParams}){
  const {e}=await searchParams;
  const me=await user();
  if(!me||!['super','approver','instructor'].includes(me.role))return(
    <div className="adm-login-bg">
      <div className="adm-login-watermark" aria-hidden="true">
        <img src="/images/universal-lms-logo.png" alt=""/>
      </div>
      <div className="adm-login-shell">
        <div className="adm-login-brand">
          <div className="adm-login-brand-logo">
            <img src="/images/universal-lms-logo.png" alt="Universal LMS Logo"/>
          </div>
          <h2 className="adm-login-brand-title">Universal Command Console</h2>
          <p className="adm-login-brand-copy">
            Manage courses, live classes, payment approvals, exams, and QR-verified certificates from one unified workspace.
          </p>
          <div className="adm-login-roles">
            <span>Super Admin</span>
            <span>Finance Approver</span>
            <span>Teacher Studio</span>
          </div>
        </div>
        <form className="adm-login-card" action={adminLogin}>
          <div className="adm-login-profile">
            <img src="/images/universal-lms-logo.png" alt="Universal Profile"/>
          </div>
          <h1 className="adm-login-title">Welcome Back</h1>
          <p className="adm-login-sub">Sign in with your staff username or email</p>
          {e&&<div className="adm-login-err">Invalid username or password.</div>}
          <label className="adm-login-field">
            <span>Username or Email</span>
            <input name="email" placeholder="e.g. oncolo@admin.local" autoComplete="username" required suppressHydrationWarning/>
          </label>
          <label className="adm-login-field">
            <span>Password</span>
            <input name="password" type="password" placeholder="Enter your password" autoComplete="current-password" required suppressHydrationWarning/>
          </label>
          <button className="adm-login-submit" suppressHydrationWarning>Sign In to Console {'\u2192'}</button>
          <p className="adm-login-foot">Protected Staff Portal {'\u00B7'} Universal Training &amp; Consultancy</p>
        </form>
      </div>
    </div>
  );

  // Single Neon PostgreSQL round-trip instead of 50+ N+1 queries
  const data=await getMany(['user','enroll','course','cert','cert_req','consult','lesson','question','progress','attempt','live_class','setting']);

  const rawUsers=data.user;
  const rawEnrollments=data.enroll;
  const rawCourses=data.course;
  const rawCerts=data.cert;
  const rawCertRequests=data.cert_req||[];
  const rawConsults=data.consult;
  const rawLessons=data.lesson;
  const rawQuestions=data.question;
  const rawProgress=data.progress;
  const rawAttempts=data.attempt;
  const rawLive=data.live_class;
  const savedSetting=data.setting.find(s=>s.id===SETTINGS_ID);
  const settings={...DEFAULT_SETTINGS,...(savedSetting||{})};

  // In-memory index maps (O(1) lookups, zero extra DB calls)
  const userMap=new Map(rawUsers.map(u=>[u.id,u]));
  const courseMap=new Map(rawCourses.map(c=>[c.id,c]));
  const certById=new Map(rawCerts.map(c=>[c.id,c]));
  // support old (uid+course, uid:course) and non-colliding (uid:cert:course) cert ID formats
  const getCert=(uid,courseId)=>certById.get(uid+':cert:'+courseId)||certById.get(uid+':'+courseId)||certById.get(uid+courseId);
  const lessonsByCourse=new Map();
  for(const l of rawLessons){
    if(!lessonsByCourse.has(l.course))lessonsByCourse.set(l.course,[]);
    lessonsByCourse.get(l.course).push(l);
  }
  const qCountByScope=new Map();
  for(const q of rawQuestions){
    qCountByScope.set(q.scope,(qCountByScope.get(q.scope)||0)+1);
  }
  const progressByKey=new Map();
  for(const p of rawProgress){
    const k=`${p.uid}:${p.course}`;
    if(!progressByKey.has(k))progressByKey.set(k,[]);
    progressByKey.get(k).push(p);
  }
  const attemptsByKey=new Map();
  for(const a of rawAttempts){
    const k=`${a.uid}:${a.course}`;
    if(!attemptsByKey.has(k))attemptsByKey.set(k,[]);
    attemptsByKey.get(k).push(a);
  }

  const enrollments=rawEnrollments.map(en=>{
    const u=userMap.get(en.uid);
    const c=courseMap.get(en.course);
    return{
      ...en,
      userName:u?.name||'\u2014',userEmail:u?.email||'',userPhone:u?.phone||'',
      userType:u?.type||'individual',userOrg:u?.org||'',userTeam:u?.team||'',
      courseTitle:c?.title||'\u2014',courseKind:c?.kind||'',
    };
  }).sort((a,b)=>a.status==='pending'?-1:1);

  const users=rawUsers.filter(u=>u.role!=='super').map(u=>({
    id:u.id,name:u.name||'',email:u.email,phone:u.phone||'',
    role:u.role,type:u.type||'individual',org:u.org||'',verified:!!u.verified,
  }));

  const certs=rawCerts.map(c=>({
    ...c,
    userName:userMap.get(c.uid)?.name||'\u2014',
    courseTitle:courseMap.get(c.course)?.title||'\u2014',
  }));

  const certRequests=rawCertRequests.map(r=>({
    ...r,
    userName:userMap.get(r.uid)?.name||'\u2014',
    courseTitle:courseMap.get(r.course)?.title||'\u2014',
  })).sort((a,b)=>a.status==='pending'?-1:1);

  const consults=rawConsults.map(c=>({
    ...c,userName:userMap.get(c.uid)?.name||'\u2014',
  }));

  const approvedEnrolls=rawEnrollments.filter(en=>en.status==='approved');
  const stateCache=new Map();
  const getState=(uid,courseId)=>{
    const k=`${uid}:${courseId}`;
    if(!stateCache.has(k)){
      stateCache.set(k,computeCourseState({
        ls:lessonsByCourse.get(courseId)||[],
        progress:progressByKey.get(k)||[],
        attempts:attemptsByKey.get(k)||[],
      }));
    }
    return stateCache.get(k);
  };

  const courses=rawCourses.map(c=>{
    const ls=(lessonsByCourse.get(c.id)||[]).sort((a,b)=>a.module-b.module||a.order-b.order);
    const active=approvedEnrolls.filter(en=>en.course===c.id);
    const avg=active.length
      ?Math.round(active.reduce((s,en)=>s+getState(en.uid,c.id).total,0)/active.length)
      :0;
    let quizCount=0;
    for(const l of ls)quizCount+=qCountByScope.get(l.id)||0;
    return{
      id:c.id,title:c.title,kind:c.kind,emi:!!c.emi,price:Number(c.price||settings.defaultPriceEtb||0),
      published:!!c.published,thumb:c.thumb||'',learners:active.length,avg,
      certified:rawCerts.filter(x=>x.course===c.id).length,
      lessonCount:ls.length,
      lessons:ls.map(l=>({id:l.id,module:l.module,topic:l.topic,title:l.title,order:l.order})),
      quizCount,
      questions:rawQuestions.filter(q=>q.scope===c.id||q.scope?.startsWith(c.id+':')||ls.some(l=>l.id===q.scope)).map(q=>({id:q.id,scope:q.scope,text:q.text,options:q.options,answer:q.answer,source:q.source||'manual'})),
      examCounts:{
        1:qCountByScope.get(`${c.id}:1`)||0,
        2:qCountByScope.get(`${c.id}:2`)||0,
        3:qCountByScope.get(`${c.id}:3`)||0,
        4:qCountByScope.get(`${c.id}:4`)||0,
      },
    };
  });

  const liveClasses=rawLive.map(lc=>({
    ...lc,
    courseTitle:courseMap.get(lc.course)?.title||'\u2014',
  })).sort((a,b)=>(a.status==='live'?-1:1));

  const studentProgress=approvedEnrolls.map(en=>{
    const u=userMap.get(en.uid);
    const c=courseMap.get(en.course);
    const s=getState(en.uid,en.course);
    const cert=getCert(en.uid,en.course);
    return{
      id:en.id,
      userName:u?.name||'\u2014',
      userEmail:u?.email||'',
      courseTitle:c?.title||'\u2014',
      doneLessons:s.list.filter(l=>l.done).length,
      totalLessons:s.list.length,
      totalScore:s.total,
      best:s.best,
      certified:Boolean(cert),
      serial:cert?.serial||'',
    };
  });

  const stats={
    users:rawUsers.length,
    pending:rawEnrollments.filter(en=>en.status==='pending').length,
    active:approvedEnrolls.length,
    certs:rawCerts.length,
    certRequests:rawCertRequests.filter(r=>r.status==='pending').length,
    consults:rawConsults.filter(c=>c.status==='submitted').length,
    courses:rawCourses.filter(c=>c.published).length,
    live:rawLive.filter(l=>l.status==='live').length,
  };

  const sp=getSantimPayConfig();
  const gatewayStatus={
    santimpayMerchantId:Boolean(sp.merchantId),
    santimpayPublicKey:Boolean(sp.publicKey),
    santimpayPrivateKey:Boolean(sp.privateKey),
    santimpayBaseUrl:sp.baseUrl,
  };

  return <AdminShell
    me={{id:me.id,role:me.role,name:me.name||me.email,email:me.email||'',phone:me.phone||''}}
    stats={stats} enrollments={enrollments} users={users}
    certs={certs} certRequests={certRequests} consults={consults} courses={courses}
    liveClasses={liveClasses} studentProgress={studentProgress}
    settings={settings} gatewayStatus={gatewayStatus}
  />;
}
