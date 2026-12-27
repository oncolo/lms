import Link from 'next/link';
import {need} from '@/lib/auth';
import {getMany} from '@/lib/db';
import {computeCourseState} from '@/lib/course';
import {getSettings} from '@/lib/settings';
import {submitPayment,approveCertRequest,requestCert} from '../actions';

export default async function DashboardPage(){
  const u=await need();

  const [data,settings]=await Promise.all([
    getMany(['enroll','course','lesson','progress','attempt','cert','cert_req','live_class']),
    getSettings(),
  ]);

  const myEnrollments=data.enroll.filter(e=>e.uid===u.id);
  const courseMap=new Map(data.course.map(c=>[c.id,c]));
  const certMap=new Map(data.cert.map(c=>[c.id,c]));
  const certReqMap=new Map((data.cert_req||[]).filter(r=>r.uid===u.id).map(r=>[r.course,r]));
  const getCert=(uid,cid)=>certMap.get(uid+':cert:'+cid)||certMap.get(uid+':'+cid)||certMap.get(uid+cid);

  const cards=myEnrollments.map(e=>{
    const c=courseMap.get(e.course);
    if(!c)return null;
    const ls=data.lesson.filter(l=>l.course===c.id);
    const progress=data.progress.filter(p=>p.uid===u.id&&p.course===c.id);
    const attempts=data.attempt.filter(a=>a.uid===u.id&&a.course===c.id);
    const s=computeCourseState({ls,progress,attempts});
    const cert=getCert(u.id,c.id);
    const certReq=certReqMap.get(c.id);
    const live=data.live_class.filter(lc=>lc.course===c.id&&lc.status!=='ended');
    return{e,c,s,cert,certReq,live};
  }).filter(Boolean);

  return(
    <>
      <section className="page-header">
        <div className="container" style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:16}}>
          <div>
            <h1>Welcome, {u.name}</h1>
            <p>{u.type==='corporate'&&u.org?`${u.org} • Corporate Learner`:'Self-Paced Learner Dashboard'} • Track progress, weighted grades &amp; certificates</p>
          </div>
          <div style={{display:'flex',gap:10}}>
            <Link href="/#courses" className="btn btn-orange btn-sm">Browse Courses</Link>
            <Link href="/consult" className="btn btn-outline btn-sm" style={{background:'rgba(255,255,255,0.12)',color:'#fff',borderColor:'rgba(255,255,255,0.25)'}}>Consultancy Portal</Link>
          </div>
        </div>
      </section>

      <div className="page-shell">
        <div className="container">
          {cards.length>0?(
            <div className="grid-2">
              {cards.map(({e,c,s,cert,certReq,live})=>{
                const doneCount=s.list.filter(l=>l.done).length;
                const totalCount=s.list.length;
                return(
                  <article className="card" key={e.id}>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12,marginBottom:14}}>
                      <div>
                        <span className="pill pill-blue" style={{marginBottom:8}}>
                          {c.kind==='training'?'Professional Training':'Consultancy'}{c.emi?' • EMI Accredited':''}
                        </span>
                        <h3 style={{margin:0,fontSize:'1.2rem',color:'var(--navy)'}}>{c.title}</h3>
                      </div>
                      <span className={`pill ${e.status==='approved'?'pill-approved':e.status==='rejected'?'pill-rejected':'pill-pending'}`}>
                        {e.status==='approved'?'Active':e.status==='rejected'?'Rejected':'Pending Approval'}
                      </span>
                    </div>

                    {e.status!=='approved'?(
                      <div style={{display:'flex',flexDirection:'column',gap:12}}>
                        <div className={`alert ${e.status==='rejected'?'alert-error':'alert-info'}`} style={{marginBottom:0}}>
                          <strong>Status: {e.status==='rejected'?'Rejected — Re-upload receipt':'Pending Admin Approval'}</strong>
                          <div style={{marginTop:4,fontSize:13}}>
                            {e.receipt
                              ?'Receipt uploaded. Admin will review your receipt and unlock this course.'
                              :`Course fee: ${Number(c.price||settings.defaultPriceEtb||0).toLocaleString()} ETB. Upload your payment receipt (ደረሰኝ) below — once approved by Admin, your course opens automatically.`}
                          </div>
                          {e.adminNote&&<div style={{marginTop:6,fontSize:13}}><strong>Admin note:</strong> {e.adminNote}</div>}
                        </div>

                        <form action={submitPayment} style={{display:'flex',flexDirection:'column',gap:10,paddingTop:10,borderTop:'1px solid var(--line)'}}>
                          <input type="hidden" name="id" value={e.id}/>
                          <div className="field" style={{marginBottom:0}}>
                            <label>Upload Payment Receipt (PDF / JPG / PNG) {!e.receipt&&'*'}</label>
                            <input type="file" name="receipt" accept=".pdf,.png,.jpg,.jpeg" required={!e.receipt}/>
                          </div>
                          <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}>
                            <button type="submit" className="btn btn-royal btn-sm">
                              {e.receipt?'Update Receipt & Resubmit':'Upload Receipt for Approval'}
                            </button>
                            {e.receipt&&<a href={`/files/${e.receipt}`} className="view-all-link">View Uploaded Receipt</a>}
                          </div>
                        </form>
                      </div>
                    ):(
                      <>
                        <div style={{marginBottom:14}}>
                          <div style={{display:'flex',justifyContent:'space-between',fontSize:13,fontWeight:700,marginBottom:6}}>
                            <span>Lesson Completion</span>
                            <span>{doneCount} / {totalCount} lessons</span>
                          </div>
                          <progress max={totalCount||1} value={doneCount}/>
                        </div>

                        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:16}}>
                          {[1,2,3,4].map(k=>(
                            <div key={k} style={{background:'var(--surface-alt)',border:'1px solid var(--line)',borderRadius:8,padding:'8px 10px',textAlign:'center'}}>
                              <span style={{display:'block',fontSize:11,color:'var(--muted)',fontWeight:600}}>{k===4?'Final (40%)':`Test ${k} (20%)`}</span>
                              <strong style={{fontSize:14,color:'var(--navy)'}}>{s.best[k]!=null?`${s.best[k]}%`:'—'}</strong>
                            </div>
                          ))}
                        </div>

                        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',paddingTop:12,borderTop:'1px solid var(--line)'}}>
                          <div>
                            <span style={{fontSize:12,color:'var(--muted)',display:'block'}}>Weighted Cumulative Grade</span>
                            <strong style={{fontSize:18,color:'var(--royal)'}}>{s.total}%</strong>
                          </div>
                          <div style={{display:'flex',gap:10,flexWrap:'wrap'}}>
                            <Link href={`/learn/${c.id}`} className="btn btn-royal btn-sm">Continue Course</Link>
                            {cert&&(
                              <>
                                <span className="pill pill-approved" style={{fontSize:11,fontFamily:'monospace'}}>{cert.serial}</span>
                                <a href={`/certificate/${cert.serial}`} target="_blank" rel="noopener noreferrer" className="btn btn-orange btn-sm">Download Certificate</a>
                              </>
                            )}
                            {!cert&&s.complete&&(
                              <Link href={`/complete/${c.id}`} className="btn btn-orange btn-sm">
                                {certReq?.status==='pending'?'Certificate Pending →':'Claim Certificate →'}
                              </Link>
                            )}
                            {!cert&&!s.complete&&certReq?.status==='pending'&&(
                              <span className="pill pill-pending" style={{fontSize:12}}>Certificate Request Pending</span>
                            )}
                            {!cert&&certReq?.status==='rejected'&&(
                              <span className="pill pill-rejected" style={{fontSize:12}}>Request Rejected</span>
                            )}
                          </div>
                        </div>
                        {live?.length>0&&(
                          <div style={{marginTop:12,paddingTop:12,borderTop:'1px dashed var(--line)',display:'flex',flexDirection:'column',gap:8}}>
                            {live.map(lc=>(
                              <div key={lc.id} style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:10,flexWrap:'wrap'}}>
                                <div>
                                  <span className={`pill ${lc.status==='live'?'pill-rejected':'pill-blue'}`} style={{marginRight:8}}>
                                    {lc.status==='live'?'LIVE NOW':'Scheduled'}
                                  </span>
                                  <strong style={{fontSize:13,color:'var(--navy)'}}>{lc.title}</strong>
                                  {lc.when&&<span style={{fontSize:12,color:'var(--muted)',marginLeft:6}}>{lc.when}</span>}
                                </div>
                                {/^https:\/\//i.test(lc.link||'')&&(
                                  <a href={lc.link} target="_blank" rel="noopener noreferrer" className="btn btn-orange btn-sm">
                                    Join Live Class
                                  </a>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </article>
                );
              })}
            </div>
          ):(
            <div className="card" style={{textAlign:'center',maxWidth:560,margin:'20px auto'}}>
              <h2 style={{margin:'0 0 8px',color:'var(--navy)'}}>No Enrolled Courses Yet</h2>
              <p style={{color:'var(--muted)',margin:'0 0 20px'}}>Explore Universal's published training and consultancy catalog to submit your first enrollment request.</p>
              <Link href="/#courses" className="btn btn-orange">Browse Course Catalog</Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}