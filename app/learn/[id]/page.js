import Link from 'next/link';
import {need} from '@/lib/auth';
import {get,getMany} from '@/lib/db';
import {computeCourseState,enrolled,EXAM,PASS} from '@/lib/course';
import {quiz,startExam,watched} from '../../actions';

function getYouTubeEmbed(url){
  if(!url||typeof url!=='string')return null;
  const s=url.trim();
  const m=s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?`https://www.youtube-nocookie.com/embed/${m[1]}?rel=0`:null;
}
import Video from './client';

export default async function LearnCoursePage({params,searchParams}){
  const u=await need();
  const {id}=await params;
  const {l,m,s}=await searchParams;

  // 2 parallel calls instead of sequential
  const [course,isEnrolled]=await Promise.all([get('course',id),enrolled(u.id,id)]);

  if(!isEnrolled)return(
    <div className="page-shell"><div className="container">
      <div className="card" style={{maxWidth:540,margin:'30px auto',textAlign:'center'}}>
        <h2 style={{margin:'0 0 8px',color:'var(--navy)'}}>Course Locked</h2>
        <p style={{color:'var(--muted)',margin:'0 0 18px'}}>This course unlocks automatically once your enrollment is approved.</p>
        <Link href="/dashboard" className="btn btn-royal">Back to Dashboard</Link>
      </div>
    </div></div>
  );

  const [data,]=await Promise.all([
    getMany(['lesson','progress','attempt','question','live_class']),
    Promise.resolve(),
  ]);

  // filter in-memory
  const ls=data.lesson.filter(x=>x.course===id);
  const progress=data.progress.filter(x=>x.uid===u.id&&x.course===id);
  const attempts=data.attempt.filter(x=>x.uid===u.id&&x.course===id);
  const st=computeCourseState({ls,progress,attempts});

  const activeLive=(data.live_class||[]).filter(lc=>lc.course===id&&lc.status!=='ended');

  const cur=st.list.find(x=>x.id===l&&x.open)??st.list.find(x=>x.open&&!x.done)??st.list[0];
  const questions=cur?data.question.filter(q=>q.scope===cur.id):[];
  const prog=cur?(progress.find(p=>p.lesson===cur.id||p.id===u.id+':'+cur.id||p.id===u.id+cur.id)||null):null;

  return(
    <>
      <section className="page-header" style={{padding:'24px 0'}}>
        <div className="container" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:16,flexWrap:'wrap'}}>
          <div>
            <span className="topbar-badge" style={{marginBottom:6,display:'inline-block'}}>{course?.emi?'EMI-Partnered Curriculum':'Universal Self-Paced LMS'}</span>
            <h1 style={{fontSize:'1.6rem'}}>{course?.title}</h1>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:16}}>
            <div style={{textAlign:'right'}}>
              <span style={{fontSize:12,color:'#dbeafe',display:'block'}}>Weighted Score</span>
              <strong style={{fontSize:20}}>{st.total}%</strong>
            </div>
            <Link href="/dashboard" className="btn btn-outline btn-sm" style={{background:'rgba(255,255,255,0.12)',color:'#fff',borderColor:'rgba(255,255,255,0.25)'}}>Dashboard</Link>
          </div>
        </div>
      </section>

      <div className="page-shell"><div className="container">
        {s&&<div className="alert alert-success" role="status">Exam submitted. Score: <strong>{s}%</strong>.</div>}
        {activeLive.length>0&&(
          <div className="alert alert-info" style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
            <div>
              <strong>{activeLive[0].status==='live'?'LIVE CLASS IN PROGRESS:':'Upcoming Live Class:'}</strong> {activeLive[0].title}
              {activeLive[0].when?` · ${activeLive[0].when}`:''}
              {activeLive[0].hostName?` · Instructor: ${activeLive[0].hostName}`:''}
            </div>
            {/^https:\/\//i.test(activeLive[0].link||'')||activeLive[0].link?.startsWith('/')&&(
              <a href={activeLive[0].link} target={activeLive[0].type==='builtin'?'_self':'_blank'} rel="noopener noreferrer" className="btn btn-orange btn-sm">
                {activeLive[0].type==='builtin'?'Join Built-in Meet':'Join Live Class'}
              </a>
            )}
          </div>
        )}
        {m&&<div className={`alert ${m==='watch'||m==='empty'?'alert-info':Number(m)>=PASS?'alert-success':'alert-error'}`} role="status">
          {m==='watch'?'Please watch the video before submitting the quiz.'
            :m==='empty'?'No questions configured for this exam yet.'
            :`Quiz score: ${m}%. Pass mark: ${PASS}%.`}
        </div>}

        <div className="lms-layout">
          <aside className="lms-sidebar">
            {[1,2,3].map(n=>{
              const ml=st.list.filter(x=>x.module===n);
              return(
                <div className="card" style={{padding:16}} key={n}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
                    <strong style={{color:'var(--navy)',fontSize:14}}>Module {n}</strong>
                    <span style={{fontSize:11.5,color:'var(--muted)',fontWeight:600}}>{ml.filter(x=>x.done).length}/{ml.length} done</span>
                  </div>
                  <div style={{display:'flex',flexDirection:'column',gap:4}}>
                    {ml.map(x=>x.open?(
                      <Link key={x.id} href={`?l=${x.id}`} className={`lesson-item${cur?.id===x.id?' active':''}`}>
                        <span>{x.topic}: {x.title}</span>
                        <span>{x.done?'✓':'▶'}</span>
                      </Link>
                    ):(
                      <div key={x.id} className="lesson-item locked">
                        <span>{x.topic}: {x.title}</span>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      </div>
                    ))}
                    {!ml.length&&<span style={{fontSize:12.5,color:'var(--muted)'}}>No lessons yet.</span>}
                  </div>
                </div>
              );
            })}

            <div className="card" style={{padding:16}}>
              <strong style={{display:'block',color:'var(--navy)',fontSize:14,marginBottom:10}}>Weighted Assessments (20/20/20/40)</strong>
              <div style={{display:'flex',flexDirection:'column',gap:8}}>
                {[1,2,3,4].map(k=>{
                  const locked=!st.unlocked(k);
                  const done=st.best[k]!=null;
                  const hint=k===4
                    ?'Complete all 3 tests first'
                    :st.list.filter(l=>l.module===k).length===0
                      ?'No lessons in this module yet'
                      :'Complete all lessons in this module';
                  return(
                    <form action={startExam} key={k} style={{margin:0}}>
                      <input type="hidden" name="course" value={id}/>
                      <input type="hidden" name="k" value={k}/>
                      <button type="submit" disabled={locked} title={locked?hint:''} suppressHydrationWarning className={'btn '+(k===4?'btn-orange':'btn-royal')+' btn-sm'} style={{width:'100%',justifyContent:'space-between',opacity:locked?0.5:1}}>
                        <span>{EXAM[k]} ({k===4?'40%':'20%'})</span>
                        <span>{done?st.best[k]+'%':locked?'🔒':'Start'}</span>
                      </button>
                    </form>
                  );
                })}
              </div>
            </div>
          </aside>

          <section>
            {cur?(
              <div className="card" key={cur.id}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10,marginBottom:14}}>
                  <div>
                    <span className="pill pill-blue" style={{marginBottom:6}}>Module {cur.module} • {cur.topic}</span>
                    <h2 style={{margin:0,color:'var(--navy)',fontSize:'1.45rem'}}>{cur.title}</h2>
                  </div>
                  {cur.material&&<a href={`/files/${cur.material}`} className="btn btn-outline btn-sm">Download Slides</a>}
                </div>

                {cur.video&&(()=>{
                  const yt=getYouTubeEmbed(cur.video);
                  if(yt){
                    const markWatched=watched.bind(null,cur.id);
                    return(
                      <div style={{marginBottom:22}}>
                        <div style={{position:'relative',width:'100%',paddingBottom:'56.25%',borderRadius:12,overflow:'hidden',border:'1px solid var(--line)',background:'#000'}}>
                          <iframe
                            src={yt}
                            title={cur.title}
                            style={{position:'absolute',inset:0,width:'100%',height:'100%',border:0}}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        </div>
                        {!prog?.watched&&(
                          <form action={markWatched} style={{marginTop:10}}>
                            <button type="submit" className="btn btn-royal btn-sm">I have watched this video — Unlock Quiz</button>
                          </form>
                        )}
                      </div>
                    );
                  }
                  return(
                    <div style={{marginBottom:22}}>
                      <Video id={cur.id} src={`/files/${cur.video}`}/>
                    </div>
                  );
                })()}

                {cur.body&&(
                  <div style={{marginBottom:22,padding:'16px 20px',background:'var(--surface)',borderRadius:12,border:'1px solid var(--line)',lineHeight:1.7,fontSize:14,whiteSpace:'pre-wrap'}}>
                    {cur.body}
                  </div>
                )}

                {cur.docUrl&&(
                  <div style={{marginBottom:22}}>
                    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8,gap:10}}>
                      <strong style={{color:'var(--navy)',fontSize:14}}>Course Document</strong>
                      <a href={cur.docUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">Open in Google Docs ↗</a>
                    </div>
                    <iframe
                      src={cur.docUrl.replace('/edit','/preview').replace('/pub','/preview')}
                      style={{width:'100%',height:520,border:'1px solid var(--line)',borderRadius:12,background:'#fff'}}
                      title="Course Document"
                      allow="fullscreen"
                    />
                  </div>
                )}

                {cur.video&&!prog?.watched
                  ?<div className="alert alert-info" style={{marginBottom:0}}>▶️ Watch the video above to unlock the quiz for this lesson.</div>
                  :prog?.passed
                    ?<div className="alert alert-success" style={{marginBottom:0}}>✅ You have already passed this lesson quiz.</div>
                    :questions.length>0
                      ?<form action={quiz}>
                        <input type="hidden" name="lesson" value={cur.id}/>
                        <h3 style={{margin:'0 0 12px',color:'var(--navy)',fontSize:'1.1rem'}}>Topic Mastery Check (Pass: {PASS}%)</h3>
                        {questions.map(q=>(
                          <fieldset key={q.id}>
                            <legend>{q.text}</legend>
                            {q.options.map((o,i)=>(
                              <label className="radio-option" key={i}>
                                <input type="radio" name={q.id} value={i} required/><span>{o}</span>
                              </label>
                            ))}
                          </fieldset>
                        ))}
                        <button type="submit" className="btn btn-orange" suppressHydrationWarning>Submit Mastery Quiz</button>
                      </form>
                      :<p style={{color:'var(--muted)',margin:0}}>No quiz questions added yet for this lesson.</p>
                }
              </div>
            ):(
              <div className="card"><p style={{margin:0,color:'var(--muted)'}}>Lessons are being prepared.</p></div>
            )}
          </section>
        </div>
      </div></div>
    </>
  );
}
