'use client';
import {useState,useActionState,useOptimistic,useTransition,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {ThemeToggle} from '../components/ThemeMotion';
import {
  approve,setRole,createStaff,
  addCourse,updateCourse,deleteCourse,deleteLesson,publish,addQuestion,updateQuestion,deleteQuestion,importExamPdf,importCoursePdf,
  addLiveClass,setLiveClassStatus,updateLiveClass,deleteLiveClass,
  advise,saveSettings,updateProfile,changePassword,approveCertRequest,
} from '../actions';

const IC={
  overview:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  approvals:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/></svg>,
  enrollments:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>,
  courses:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>,
  users:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  certs:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>,
  consults:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  live:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>,
  settings:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  account:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  menu:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  collapse:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>,
  expand:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>,
  search:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  check:<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  x:<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  download:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
  chevron:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>,
  cert_requests:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>,
  users_kpi:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  clock:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  activity:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  award:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>,
  msg:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>,
  book:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>,
};

const AVATAR_COLORS=['#4f46e5','#0891b2','#059669','#d97706','#dc2626','#7c3aed','#db2777','#0284c7'];
function Avatar({name='',size}){
  const initials=(name||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
  const color=AVATAR_COLORS[(name.charCodeAt(0)||0)%AVATAR_COLORS.length];
  const dim=size==='md'?36:28;
  const fs=size==='md'?13:11;
  return(
    <span style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:dim,height:dim,borderRadius:'50%',background:color,color:'#fff',fontWeight:600,fontSize:fs,flexShrink:0,userSelect:'none'}}>
      {initials}
    </span>
  );
}

const ALL_NAV=[
  {id:'overview',label:'Overview',roles:['super','approver','instructor']},
  {id:'approvals',label:'Approvals',roles:['super','approver']},
  {id:'enrollments',label:'Enrollments',roles:['super','approver']},
  {id:'courses',label:'Courses & Exams',roles:['super','instructor','approver']},
  {id:'live',label:'Live Classes',roles:['super','instructor']},
  {id:'users',label:'Users & Staff',roles:['super','approver']},
  {id:'certs',label:'Certificates',roles:['super','approver','instructor']},
  {id:'cert_requests',label:'Cert Requests',roles:['super','approver']},
  {id:'consults',label:'Consultancy',roles:['super','instructor','approver']},
  {id:'settings',label:'Settings',roles:['super']},
  {id:'account',label:'Account',roles:['super','approver','instructor']},
];

const PILL={
  approved:'ap-pill ap-pill-green',pending:'ap-pill ap-pill-amber',
  rejected:'ap-pill ap-pill-red',submitted:'ap-pill ap-pill-amber',
  scheduled:'ap-pill ap-pill-blue',delivered:'ap-pill ap-pill-green',
};

const KPI_ICONS={blue:IC.users_kpi,amber:IC.clock,green:IC.activity,purple:IC.award,orange:IC.msg,teal:IC.book};
const EXAM_LABELS={1:'Test 1 (20%)',2:'Test 2 (20%)',3:'Test 3 (20%)',4:'Final Exam (40%)'};

function CertsTab({certs,q,me,IC,filt}){
  const [editCert,setEditCert]=useState(null);
  const [msg,setMsg]=useState(null);
  const [loading,setLoading]=useState(null);

  const action=async(id,payload)=>{
    setLoading(id+payload.action);
    setMsg(null);
    try{
      const r=await fetch(`/api/admin/certificates/${encodeURIComponent(id)}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
      const d=await r.json();
      setMsg({ok:r.ok,text:d.message||d.error});
      if(r.ok&&editCert?.id===id)setEditCert(null);
    }catch{setMsg({ok:false,text:'Network error'});}
    finally{setLoading(null);}
  };

  const canManage=['super','approver'].includes(me.role);
  const filtered=certs.filter(c=>!q||filt(c.userName)||filt(c.courseTitle)||filt(c.serial));

  return(
    <div className="ap-panel">
      <div className="ap-panel-head">Certificates <span className="ap-count-badge">{certs.length}</span></div>
      {msg&&<div className={`ap-alert ${msg.ok?'ap-alert-ok':'ap-alert-err'}`} style={{marginBottom:12}}>{msg.text}</div>}
      <div className="ap-table-wrap">
        <table className="ap-table">
          <thead><tr><th>Trainee</th><th>Course</th><th>Score</th><th>Date</th><th>Serial</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {filtered.map(c=>(
              <tr key={c.id} style={c.revoked?{opacity:0.5}:undefined}>
                <td><div className="ap-list-name">{c.userName}</div></td>
                <td>{c.courseTitle}</td>
                <td><strong>{c.score}%</strong></td>
                <td>{c.date}</td>
                <td><code className="ap-mono">{c.serial}</code></td>
                <td>
                  {c.revoked
                    ?<span className="ap-pill ap-pill-red">Revoked</span>
                    :c.flagged
                      ?<span className="ap-pill ap-pill-amber">{'\u2691'} Flagged</span>
                      :<span className="ap-pill ap-pill-green">Valid</span>}
                </td>
                <td>
                  <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
                    <a href={`/certificate/${c.serial}`} target="_blank" rel="noopener noreferrer" className="ap-dl-btn">{IC.download}</a>
                    {canManage&&<>
                      <button className="ap-dl-btn" onClick={()=>setEditCert(c)} title="Edit">{'\u270E'}</button>
                      <button className="ap-dl-btn" disabled={!!loading}
                        style={c.flagged?{borderColor:'#f59e0b',color:'#f59e0b'}:{}}
                        onClick={()=>action(c.id,{action:'flag',note:''})} title={c.flagged?'Remove flag':'Flag'}>
                        {loading===c.id+'flag'?'\u2026':'\u2691'}
                      </button>
                      <button className="ap-dl-btn" disabled={!!loading}
                        style={c.revoked?{borderColor:'#10b981',color:'#10b981'}:{borderColor:'#dc2626',color:'#dc2626'}}
                        onClick={()=>{
                          if(!c.revoked&&!confirm(`Revoke certificate for ${c.userName}?`))return;
                          action(c.id,{action:c.revoked?'restore':'revoke'});
                        }}>
                        {loading===c.id+(c.revoked?'restore':'revoke')?'\u2026':c.revoked?'Restore':'Revoke'}
                      </button>
                    </>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length===0&&<p className="ap-empty">No certificates found</p>}
      </div>

      {/* Edit Modal */}
      {editCert&&(
        <div className="ap-modal-backdrop" onClick={()=>setEditCert(null)} role="dialog" aria-modal="true">
          <div className="ap-modal-card" onClick={e=>e.stopPropagation()} style={{maxWidth:480}}>
            <div className="ap-modal-head">
              <div className="ap-list-name" style={{fontSize:15}}>Edit Certificate {'\u2014'} {editCert.serial}</div>
              <button type="button" className="ap-nav-toggle" onClick={()=>setEditCert(null)}>{'\u2715'}</button>
            </div>
            <div className="ap-modal-body" style={{padding:'20px 24px',display:'flex',flexDirection:'column',gap:12}}>
              <label className="ap-field-label">Holder Name
                <input id="ec-name" defaultValue={editCert.userName}/>
              </label>
              <label className="ap-field-label">Date Issued
                <input id="ec-date" type="date" defaultValue={editCert.date}/>
              </label>
              <label className="ap-field-label">Score (%)
                <input id="ec-score" type="number" min="0" max="100" defaultValue={editCert.score}/>
              </label>
              <label className="ap-field-label">Flag Note (optional)
                <input id="ec-note" defaultValue={editCert.flagNote||''}/>
              </label>
            </div>
            <div className="ap-modal-foot">
              <button className="ap-btn-reject" onClick={()=>setEditCert(null)}>Cancel</button>
              <button className="ap-btn-save" disabled={!!loading} onClick={()=>{
                action(editCert.id,{
                  action:'edit',
                  holderName:document.getElementById('ec-name').value,
                  date:document.getElementById('ec-date').value,
                  score:document.getElementById('ec-score').value,
                });
              }}>{loading?'Saving\u2026':'Save Changes'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const SPARK_PATHS=[
  'M2 22 L18 20 L34 17 L50 18 L66 13 L82 6',
  'M2 22 L20 22 L38 22 L56 22 L70 19 L82 6',
  'M2 21 L22 20 L42 19 L62 17 L74 14 L82 7',
  'M2 16 L20 15 L40 16 L60 13 L82 14',
];

function KpiSpark({idx=0}){
  return(
    <svg className="ap-spark" viewBox="0 0 86 26" fill="none" aria-hidden="true">
      <path d={SPARK_PATHS[idx%SPARK_PATHS.length]} stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function AreaTrendChart({courses=[]}){
  const items=courses.slice(0,8).map((c,i)=>({
    label:c.title.length>8?c.title.slice(0,7)+'\u2026':c.title,
    val:c.learners>0?c.avg:(c.lessonCount*12+c.quizCount*4+((i+1)*7)%35),
  }));
  const data=items.length>=2?items:[
    {label:'C1',val:18},{label:'C2',val:26},{label:'C3',val:42},{label:'C4',val:24},{label:'C5',val:68},
  ];
  const W=560,H=190,padX=28,padY=20;
  const maxVal=Math.max(100,...data.map(d=>d.val));
  const step=(W-padX*2)/Math.max(1,data.length-1);
  const pts=data.map((d,i)=>({
    x:padX+i*step,
    y:H-padY-(d.val/maxVal)*(H-padY*2),
    label:d.label,
    val:d.val,
  }));
  const line=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area=`${line} L${pts[pts.length-1].x.toFixed(1)},${H-padY} L${pts[0].x.toFixed(1)},${H-padY} Z`;

  return(
    <svg viewBox={`0 0 ${W} ${H+26}`} className="ap-chart-svg" role="img" aria-label="Course performance trend">
      <defs>
        <linearGradient id="apGreenArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1546b8" stopOpacity="0.22"/>
          <stop offset="100%" stopColor="#1546b8" stopOpacity="0.01"/>
        </linearGradient>
      </defs>
      {[0,0.33,0.66,1].map(f=>{
        const gy=padY+f*(H-padY*2);
        return <line key={f} x1={padX} y1={gy} x2={W-padX} y2={gy} stroke="#dde5f2" strokeWidth="1" strokeDasharray="3 3"/>;
      })}
      <path d={area} fill="url(#apGreenArea)"/>
      <path d={line} fill="none" stroke="#1546b8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
      {pts.map((p,i)=>(
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4.5" fill="#ffffff" stroke="#1546b8" strokeWidth="2.4"/>
          <text x={p.x} y={H+14} textAnchor="middle" fontSize="11" fill="#64748b" fontWeight="600">{p.label}</text>
        </g>
      ))}
    </svg>
  );
}

function CategoryDonutChart({courses=[],enrollments=[],certs=[]}){
  const trainingCount=courses.filter(c=>c.kind==='training').length;
  const consultCount=courses.filter(c=>c.kind==='consultancy').length;
  const approvedCount=enrollments.filter(e=>e.status==='approved').length;
  const certCount=certs.length;
  const raw=[
    {label:'Training Programs',val:Math.max(trainingCount,1),color:'#1546b8'},
    {label:'Consultancy Tracks',val:Math.max(consultCount,0),color:'#93c5fd'},
    {label:'Active Enrollments',val:approvedCount,color:'#ef4444'},
    {label:'Issued Certificates',val:certCount,color:'#6366f1'},
  ].filter(s=>s.val>0);
  const total=raw.reduce((s,x)=>s+x.val,0)||1;
  const r=44,circ=2*Math.PI*r;
  let offset=0;

  return(
    <div className="ap-donut-wrap">
      <div className="ap-donut-svg-box">
        <svg viewBox="0 0 120 120" width="144" height="144" aria-label="Distribution chart">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="18"/>
          {raw.map(s=>{
            const len=(s.val/total)*circ;
            const el=(
              <circle
                key={s.label}
                cx="60" cy="60" r={r} fill="none"
                stroke={s.color} strokeWidth="18"
                strokeDasharray={`${len} ${circ-len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 60 60)"
              />
            );
            offset+=len;
            return el;
          })}
          <text x="60" y="58" textAnchor="middle" fontSize="15" fontWeight="800" fill="currentColor">{courses.length}</text>
          <text x="60" y="73" textAnchor="middle" fontSize="9" fontWeight="600" fill="#78716c">COURSES</text>
        </svg>
      </div>
      <div className="ap-donut-legend">
        {raw.map(s=>(
          <div className="ap-donut-row" key={s.label}>
            <span className="ap-donut-dot" style={{background:s.color}}/>
            <span className="ap-donut-label">{s.label}</span>
            <strong className="ap-donut-pct">{Math.round((s.val/total)*100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}



function MeetForm({courses,liveAction,livePending}){
  const [meetType,setMeetType]=useState('external');
  return(
    <form action={liveAction} className="ap-form-grid">
      <select name="course" required defaultValue={courses[0]?.id||''}>
        {courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <input name="title" placeholder="Session title" required/>
      <input name="when" type="datetime-local"/>
      <select name="type" value={meetType} onChange={e=>setMeetType(e.target.value)}>
        <option value="builtin">Universal Native Classroom (Built-in WebRTC)</option>
        <option value="external">External Link (Optional)</option>
      </select>
      {meetType==='external'&&(
        <input name="link" placeholder="https://meet.google.com/..." required/>
      )}
      <label className="ap-field-label">Cover Photo (optional)
        <input type="file" name="thumb" accept="image/*"/>
      </label>
      <input name="note" placeholder="Note / description (optional)"/>
      <select name="status" defaultValue="scheduled">
        <option value="scheduled">Schedule for Later</option>
        <option value="live">Go Live Now</option>
      </select>
      <button type="submit" className="ap-btn-save" disabled={livePending}>
        {livePending?'Saving\u2026':'+ Save Live Class'}
      </button>
    </form>
  );
}

function EditLiveModal({lc,onClose}){
  const [state,action,pending]=useActionState(updateLiveClass,null);
  const [type,setType]=useState(lc.type||'external');
  if(state?.ok)onClose();
  return(
    <div className="ap-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="ap-modal-card" onClick={e=>e.stopPropagation()} style={{maxWidth:480}}>
        <div className="ap-modal-head">
          <div className="ap-list-name" style={{fontSize:15}}>Edit Live Session</div>
          <button type="button" className="ap-nav-toggle" onClick={onClose}>{'\u2715'}</button>
        </div>
        <div className="ap-modal-body" style={{padding:'16px 20px'}}>
          {state?.error&&<div className="ap-alert ap-alert-err" style={{marginBottom:10}}>{state.error}</div>}
          <form action={action} style={{display:'flex',flexDirection:'column',gap:10}}>
            <input type="hidden" name="id" value={lc.id}/>
            <label className="ap-field-label">Title<input name="title" defaultValue={lc.title} required/></label>
            <label className="ap-field-label">Date &amp; Time<input name="when" type="datetime-local" defaultValue={lc.when||''}/></label>
            <label className="ap-field-label">Type
              <select name="type" value={type} onChange={e=>setType(e.target.value)}>
                <option value="builtin">Universal Native Classroom (Built-in WebRTC)</option>
                <option value="external">External Link (Optional)</option>
              </select>
            </label>
            {type==='external'&&<label className="ap-field-label">Meeting Link<input name="link" defaultValue={lc.link||''} placeholder="https://"/></label>}
            <label className="ap-field-label">Note<input name="note" defaultValue={lc.note||''}/></label>
            <label className="ap-field-label">Cover Photo
              {lc.thumb&&<img src={`/files/${lc.thumb}`} alt="" style={{width:'100%',height:100,objectFit:'cover',borderRadius:6,marginBottom:6}}/>}
              <input type="file" name="thumb" accept="image/*"/>
            </label>
            <button type="submit" className="ap-btn-save" disabled={pending}>{pending?'Saving\u2026':'Save Changes'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell({me,stats,enrollments,users,certs,certRequests=[],consults,courses,liveClasses=[],studentProgress=[],settings,gatewayStatus}){
  const router=useRouter();
  const manageRef=useRef(null);
  const NAV=ALL_NAV.filter(n=>n.roles.includes(me.role));
  const [tab,setTab]=useState(me.role==='instructor'?'courses':'overview');
  const [q,setQ]=useState('');
  const [selectedCourseId,setSelectedCourseId]=useState(courses[0]?.id||'');
  const [managingCourse,setManagingCourse]=useState(false);
  const [courseMsg,setCourseMsg]=useState(null);
  const [courseBusy,setCourseBusy]=useState(false);
  const [collapsed,setCollapsed]=useState(false);
  const [mobileOpen,setMobileOpen]=useState(false);
  const [profileState,profileAction,profilePending]=useActionState(updateProfile,null);
  const [pwState,pwAction,pwPending]=useActionState(changePassword,null);
  const [pdfState,pdfAction,pdfPending]=useActionState(importExamPdf,null);
  const [coursePdfState,coursePdfAction,coursePdfPending]=useActionState(importCoursePdf,null);
  const [staffState,staffAction,staffPending]=useActionState(createStaff,null);
  const [liveState,liveAction,livePending]=useActionState(addLiveClass,null);
  const [previewEnroll,setPreviewEnroll]=useState(null);
  const [editLive,setEditLive]=useState(null);
  const [editCourse,setEditCourse]=useState(null);
  const [editQ,setEditQ]=useState(null); // {id,scope,text,options,answer}
  const [editQState,editQAction,editQPending]=useActionState(updateQuestion,null);
  const [lessonState,setLessonState]=useState(null);
  const [lessonPending,setLessonPending]=useState(false);
  const [uploadPct,setUploadPct]=useState(0);

  const streamUpload=(file,label)=>new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST',`/api/upload?name=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress=(ev)=>{
      if(ev.lengthComputable){
        const pct=Math.round((ev.loaded/ev.total)*100);
        setUploadPct(pct);
        setLessonState({ok:true,message:`Uploading ${label}: ${pct}%`});
      }
    };
    xhr.onload=()=>{
      try{
        const d=JSON.parse(xhr.responseText||'{}');
        if(xhr.status>=200&&xhr.status<300&&d.name)resolve(d.name);
        else reject(new Error(d.error||`Upload failed (${xhr.status})`));
      }catch{reject(new Error(`Upload failed (${xhr.status})`));}
    };
    xhr.onerror=()=>reject(new Error('Network error while uploading file.'));
    xhr.send(file);
  });

  const handleAddLesson=async(e)=>{
    e.preventDefault();setLessonPending(true);setLessonState(null);setUploadPct(0);
    const form=e.target;const courseId=form.course.value;
    try{
      const videoFile=form.video?.files?.[0];
      const matFile=form.material?.files?.[0];
      let video='';let material='';
      if(videoFile&&videoFile.size>0){
        video=await streamUpload(videoFile,'video');
      }else if(form.videoUrl?.value?.trim()){
        video=form.videoUrl.value.trim();
      }
      if(matFile&&matFile.size>0){
        material=await streamUpload(matFile,'material');
      }
      setLessonState({ok:true,message:'Saving lesson...'});
      const res=await fetch(`/api/courses/${courseId}/lessons`,{
        method:'POST',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({
          module:Number(form.module.value||1),
          order:Number(form.order.value||1),
          topic:form.topic.value.trim(),
          subTopic:form.subTopic.value.trim(),
          title:form.title.value.trim(),
          docUrl:form.docUrl?.value?.trim()||'',
          video,
          material,
        }),
      });
      const data=await res.json();
      if(!res.ok)setLessonState({ok:false,error:data.error||'Failed'});
      else{setLessonState({ok:true,message:'Lesson & video saved!'});setUploadPct(0);form.reset();router.refresh();}
    }catch(err){setLessonState({ok:false,error:err?.message||'Upload failed.'});}
    finally{setLessonPending(false);}
  };

  const [isPending,startTransition]=useTransition();
  const [optimisticEnrollments,updateOptimistic]=useOptimistic(
    enrollments,(prev,{id,status,note})=>prev.map(e=>e.id===id?{...e,status,adminNote:note??e.adminNote}:e)
  );
  const handleApprove=async(id,status,note)=>{
    startTransition(async()=>{
      updateOptimistic({id,status,note});
      const fd=new FormData();fd.set('id',id);fd.set('do',status);fd.set('note',note||'');
      await approve(fd);
    });
  };

  const pending=optimisticEnrollments.filter(e=>e.status==='pending');
  const canTeach=['super','instructor'].includes(me.role);
  const filt=s=>String(s||'').toLowerCase().includes(q.toLowerCase());
  const selectedCourse=courses.find(c=>c.id===selectedCourseId)||courses[0];
  const selectTab=(id)=>{setTab(id);setQ('');setMobileOpen(false);};
  const todayLabel=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});

  return(
    <div className={`ap-root${collapsed?' ap-collapsed':''}`}>

      {mobileOpen&&<div className="ap-backdrop" onClick={()=>setMobileOpen(false)} aria-hidden="true"/>}

      {/* -- Forest Green Sidebar -- */}
      <aside className={`ap-sidebar${mobileOpen?' open':''}`}>
        <div className="ap-sidebar-top" style={{display:'flex',flexDirection:'column',flex:1,overflow:'hidden'}}>
          <button type="button" className="ap-brand" onClick={()=>selectTab('account')} title="Account & Profile">
            <div className="ap-brand-mark" style={{background:'#ffffff',padding:4}}>
              <img src="/images/universal-lms-logo.png" alt="Universal Logo" style={{width:'100%',height:'100%',objectFit:'contain',display:'block'}}/>
            </div>
            <div className="ap-brand-text">
              <div className="ap-brand-name">{me.name||'Admin'}</div>
              <div className="ap-brand-sub">{me.role==='super'?'Super Admin':me.role==='instructor'?'Teacher Studio':'Approver'}</div>
            </div>
          </button>
          <button type="button" className="ap-mobile-close ap-mobile-close-abs" onClick={()=>setMobileOpen(false)} aria-label="Close">{IC.x}</button>

          <nav className="ap-nav" aria-label="Admin navigation">
            {NAV.map(n=>{
              const urgentCount=n.id==='approvals'?stats.pending:n.id==='cert_requests'?stats.certRequests:n.id==='live'?stats.live:0;
              const infoCount=n.id==='courses'?courses.length:n.id==='users'?stats.users:0;
              return(
                <button key={n.id} type="button" onClick={()=>selectTab(n.id)}
                  title={collapsed?n.label:undefined}
                  className={`ap-nav-btn${tab===n.id?' active':''}`}>
                  <span className="ap-nav-ic">{IC[n.id]}</span>
                  <span className="ap-nav-label">{n.label}</span>
                  {urgentCount>0&&<span className="ap-nav-badge ap-badge-red">{urgentCount}</span>}
                  {urgentCount===0&&infoCount>0&&<span className="ap-nav-badge ap-badge-muted">{infoCount}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="ap-sidebar-foot">
          <a href="/api/logout?to=/admin" className="ap-nav-btn" style={{padding:'8px 10px',color:'#fca5a5'}} title="Sign out">
            <span className="ap-nav-ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>
            <span className="ap-nav-label">Sign out</span>
          </a>
        </div>
      </aside>

      {/* -- Main -- */}
      <div className="ap-main">
        <header className="ap-topbar">
          <div className="ap-topbar-left">
            <button type="button" className="ap-nav-toggle ap-desktop-only" onClick={()=>setCollapsed(c=>!c)} aria-label="Toggle sidebar">
              {collapsed?IC.expand:IC.collapse}
            </button>
            <button type="button" className="ap-nav-toggle ap-mobile-only" onClick={()=>setMobileOpen(true)} aria-label="Open menu">
              {IC.menu}
            </button>
            <div className="ap-search-wrap">
              <span className="ap-search-ic">{IC.search}</span>
              <input className="ap-search-input" placeholder="Search learners, courses, certificates..." value={q} onChange={e=>setQ(e.target.value)}/>
            </div>
          </div>
          <div className="ap-topbar-right">
            <span className="ap-date-pill" suppressHydrationWarning>{todayLabel}</span>
            <button type="button" className="ap-icon-circle" onClick={()=>selectTab('approvals')} title="Pending Approvals" style={{position:'relative'}}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              {stats.pending>0&&<span className="ap-bell-dot">{stats.pending}</span>}
            </button>
            <ThemeToggle />
            <a href="/admin" className="ap-icon-circle" title="Refresh Dashboard">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            </a>
            {me.role==='super'&&(
              <button type="button" className="ap-icon-circle" onClick={()=>selectTab('settings')} title="Settings">{IC.settings}</button>
            )}
            <button type="button" className="ap-profile-pill" onClick={()=>selectTab('account')}>
              <span style={{width:34,height:34,borderRadius:'50%',background:'#ffffff',border:'1px solid #dbeafe',display:'inline-flex',alignItems:'center',justifyContent:'center',padding:3,flexShrink:0,overflow:'hidden'}}>
                <img src="/images/universal-lms-logo.png" alt="Universal Profile" style={{width:'100%',height:'100%',objectFit:'contain',display:'block'}}/>
              </span>
              <span className="ap-profile-meta">
                <strong>{me.name||'Admin'}</strong>
                <small>{me.role==='super'?'Super Admin':me.role==='instructor'?'Teacher':'Approver'}</small>
              </span>
            </button>
          </div>
        </header>

        <div className="ap-body">

          {/* == OVERVIEW == */}
          {tab==='overview'&&<>
            <div className="ap-kpi-grid ap-kpi-4">
              {[
                {label:'Pending Approvals',val:stats.pending,sub:`${stats.certRequests||0} cert requests \u00B7 ${stats.consults||0} consults`,grad:'ap-grad-purple',ic:IC.approvals},
                {label:'Active Learners',val:stats.active,sub:`${stats.certs} certified \u00B7 self-paced`,grad:'ap-grad-green',ic:IC.users},
                {label:'Total Accounts',val:stats.users,sub:`${users.filter(u=>u.role==='instructor').length} teachers \u00B7 ${users.filter(u=>u.role==='trainee').length} students`,grad:'ap-grad-amber',ic:IC.enrollments},
                {label:'Course Status',val:`${stats.courses}/${courses.length}`,sub:`${courses.reduce((s,c)=>s+c.lessonCount,0)} lessons \u00B7 ${courses.reduce((s,c)=>s+c.quizCount,0)} quiz items`,grad:'ap-grad-pink',ic:IC.courses},
              ].map((k,i)=>(
                <div key={k.label} className={`ap-kpi-vibrant ${k.grad}`}>
                  <div className="ap-kv-top">
                    <div>
                      <div className="ap-kv-label">{k.label}</div>
                      <div className="ap-kv-val">{k.val}</div>
                    </div>
                    <div className="ap-kv-ic">{k.ic}</div>
                  </div>
                  <KpiSpark idx={i}/>
                  <div className="ap-kv-sub">{k.sub}</div>
                </div>
              ))}
            </div>

            <div className="ap-charts-row">
              <div className="ap-panel ap-chart-panel">
                <div className="ap-chart-head">
                  <div>
                    <h2 className="ap-serif-title">Course Progress &amp; Engagement</h2>
                    <p className="ap-chart-sub">Average performance &amp; lesson coverage across active courses</p>
                  </div>
                  <button type="button" className="ap-outline-pill" onClick={()=>selectTab('courses')}>
                    Full Analytics
                  </button>
                </div>
                <AreaTrendChart courses={courses}/>
              </div>

              <div className="ap-panel ap-chart-panel">
                <div className="ap-chart-head">
                  <div>
                    <h2 className="ap-serif-title">Programs Breakdown</h2>
                    <p className="ap-chart-sub">Distribution across LMS items</p>
                  </div>
                </div>
                <CategoryDonutChart courses={courses} enrollments={enrollments} certs={certs}/>
              </div>
            </div>

            <div className="ap-overview-cols">
              <div className="ap-panel">
                <div className="ap-panel-head">
                  <span>Pending Approvals</span>
                  {stats.pending>0&&<span className="ap-count-badge">{stats.pending}</span>}
                </div>
                {pending.length===0
                  ?<p className="ap-empty">All caught up {'\u2713'}</p>
                  :pending.slice(0,5).map(e=>(
                    <div key={e.id} className="ap-list-row">
                      <Avatar name={e.userName}/>
                      <div className="ap-list-info">
                        <div className="ap-list-name">{e.userName}</div>
                        <div className="ap-list-sub">{e.courseTitle}</div>
                      </div>
                      <span className="ap-pill ap-pill-amber">pending</span>
                    </div>
                  ))}
                {pending.length>5&&['super','approver'].includes(me.role)&&
                  <button className="ap-more-btn" onClick={()=>selectTab('approvals')}>
                    View all {pending.length} <span className="ap-more-ic">{IC.chevron}</span>
                  </button>}
              </div>

              <div className="ap-panel">
                <div className="ap-panel-head">Courses</div>
                {courses.map(c=>(
                  <div key={c.id} className="ap-list-row">
                    <div className="ap-list-info">
                      <div className="ap-list-name">{c.title}</div>
                      <div className="ap-list-sub">{c.lessonCount} lessons {'\u00B7'} {c.learners} learners {'\u00B7'} avg {c.avg}%</div>
                    </div>
                    <span className={`ap-pill ${c.published?'ap-pill-green':'ap-pill-gray'}`}>{c.published?'Live':'Draft'}</span>
                  </div>
                ))}
                {courses.length===0&&<p className="ap-empty">No courses yet</p>}
              </div>

              <div className="ap-panel">
                <div className="ap-panel-head">Recent Certificates</div>
                {certs.length===0
                  ?<p className="ap-empty">No certificates yet</p>
                  :certs.slice(-5).reverse().map(c=>(
                    <div key={c.id} className="ap-list-row">
                      <Avatar name={c.userName}/>
                      <div className="ap-list-info">
                        <div className="ap-list-name">{c.userName}</div>
                        <div className="ap-list-sub">{c.courseTitle} {'\u00B7'} {c.score}%</div>
                      </div>
                      <span className="ap-pill ap-pill-green">issued</span>
                    </div>
                  ))}
              </div>
            </div>
          </>}

          {/* == APPROVALS == */}
          {tab==='approvals'&&(
            <div className="ap-panel">
              <div className="ap-panel-head">
                <span>Enrollment &amp; Payment Approvals</span>
                <div className="ap-filter-row">
                  {['pending','approved','rejected'].map(s=>(
                    <button key={s} onClick={()=>setQ(q===s?'':s)}
                      className={`ap-filter-btn${q===s?' active':''}`}>{s}</button>
                  ))}
                </div>
              </div>
              <div className="ap-approval-list">
                {optimisticEnrollments
                  .filter(e=>!q||e.status===q||filt(e.userName)||filt(e.courseTitle)||filt(e.txRef))
                  .map(e=>(
                  <div key={e.id} className="ap-approval-row">
                    <Avatar name={e.userName} size="md"/>
                    <div className="ap-approval-info">
                      <div className="ap-list-name">{e.userName}</div>
                      <div className="ap-list-sub">{e.userEmail} {'\u00B7'} {e.userPhone||'\u2014'}</div>
                      <div className="ap-list-sub">
                        {e.courseTitle}
                        {e.payMethod?` \u00B7 Paid via ${e.payMethod}`:''}
                        {e.txRef?` (${e.txRef})`:''}
                        {e.amount?` \u00B7 ${e.amount}`:''}
                        {e.userType==='corporate'&&` \u00B7 ${e.userOrg||'Corporate'} (${e.userTeam||'?'} staff)`}
                      </div>
                      {e.receipt?(
                        <div style={{display:'flex',alignItems:'center',gap:10,marginTop:8,flexWrap:'wrap'}}>
                          {!/\.pdf$/i.test(e.receipt)&&(
                            <img src={`/files/${e.receipt}`} alt="Receipt" onClick={()=>setPreviewEnroll(e)}
                              style={{width:56,height:56,objectFit:'cover',borderRadius:8,border:'1px solid var(--bk-border)',cursor:'pointer'}}/>
                          )}
                          <button type="button" className="ap-dl-btn" onClick={()=>setPreviewEnroll(e)}>
                            {IC.search} View Receipt ({/\.pdf$/i.test(e.receipt)?'PDF':'Photo'})
                          </button>
                        </div>
                      ):(
                        <span className="ap-pill ap-pill-gray" style={{marginTop:6}}>No receipt yet</span>
                      )}
                      {e.adminNote&&<div className="ap-list-sub" style={{marginTop:4}}>Note: {e.adminNote}</div>}
                    </div>
                    <div className="ap-approval-actions" style={{flexDirection:'column',alignItems:'flex-end',gap:8}}>
                      <span className={PILL[e.status]||'ap-pill ap-pill-gray'}>{e.status}</span>
                      {e.status==='pending'&&(()=>{
                        let noteVal=e.adminNote||'';
                        return(
                          <div className="ap-action-btns" style={{flexWrap:'wrap',justifyContent:'flex-end'}}>
                            <input placeholder="Remark (optional)" defaultValue={noteVal}
                              onChange={ev=>noteVal=ev.target.value}
                              style={{width:160,padding:'6px 10px',fontSize:12.5}}/>
                            <button type="button" className="ap-btn-approve" disabled={isPending}
                              onClick={()=>handleApprove(e.id,'approved',noteVal)}>
                              {IC.check} Approve
                            </button>
                            <button type="button" className="ap-btn-reject" disabled={isPending}
                              onClick={()=>handleApprove(e.id,'rejected',noteVal)}>
                              {IC.x} Reject
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
                {enrollments.length===0&&<p className="ap-empty">No enrollment requests</p>}
              </div>
            </div>
          )}

          {/* == ENROLLMENTS == */}
          {tab==='enrollments'&&(
            <div className="ap-panel">
              <div className="ap-panel-head">All Enrollments <span className="ap-count-badge">{enrollments.length}</span></div>
              <div className="ap-table-wrap">
                <table className="ap-table">
                  <thead><tr><th>Trainee</th><th>Course</th><th>Receipt</th><th>Type</th><th>Status</th></tr></thead>
                  <tbody>
                    {enrollments.filter(e=>!q||filt(e.userName)||filt(e.courseTitle)).map(e=>(
                      <tr key={e.id}>
                        <td><div className="ap-list-name">{e.userName}</div><div className="ap-list-sub">{e.userEmail}</div></td>
                        <td>{e.courseTitle}</td>
                        <td>{e.receipt
                          ?<button type="button" className="ap-dl-btn" onClick={()=>setPreviewEnroll(e)}>View {/\.pdf$/i.test(e.receipt)?'PDF':'Photo'}</button>
                          :<span className="ap-list-sub">{'\u2014'}</span>}
                        </td>
                        <td>{e.userType==='corporate'?e.userOrg||'Corporate':'Individual'}</td>
                        <td><span className={PILL[e.status]||'ap-pill ap-pill-gray'}>{e.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* == COURSES & EXAMS == */}
          {tab==='courses'&&(
            <div style={{display:'flex',flexDirection:'column',gap:20}}>
              {canTeach&&(
                <div className="ap-panel" style={{borderTop:'3px solid #8b5cf6'}}>
                  <div className="ap-panel-head">
                    <span style={{color:'#8b5cf6'}}>&#9889; PDF &#8594; Auto-Generate Lessons &amp; Exam Questions</span>
                  </div>
                  <p className="ap-list-sub" style={{whiteSpace:'normal',margin:'0 0 14px'}}>
                    Upload a course PDF {'\u2014'} the system will automatically split it into lessons by chapter/section and generate quiz questions for each lesson, plus add explicit MCQs to the exam bank.
                  </p>
                  {coursePdfState?.error&&<div className="ap-alert ap-alert-err">{coursePdfState.error}</div>}
                  {coursePdfState?.ok&&<div className="ap-alert ap-alert-ok">{coursePdfState.message}</div>}
                  <form action={coursePdfAction} className="ap-form-grid">
                    <select name="course" required defaultValue={courses[0]?.id||''}>
                      {courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                    <select name="examScope">
                      {[1,2,3,4].map(k=>(
                        <option key={k} value={k}>{EXAM_LABELS[k]} {'\u2014'} explicit MCQs go here</option>
                      ))}
                    </select>
                    <input type="file" name="pdf" accept="application/pdf,.pdf" required/>
                    <button type="submit" className="ap-btn-save" disabled={coursePdfPending} style={{background:'#8b5cf6',borderColor:'#8b5cf6'}}>
                      {coursePdfPending?'Processing PDF...':'Auto-Generate from PDF'}
                    </button>
                  </form>
                </div>
              )}
              {canTeach&&(
                <div className="ap-panel">
                  <div className="ap-panel-head">Create New Course</div>
                  <form action={addCourse} className="ap-form-grid">
                    <input name="title" placeholder="Course title" required/>
                    <select name="kind">
                      <option value="training">Short-term training</option>
                      <option value="consultancy">Consultancy</option>
                    </select>
                    <input name="price" type="number" min="0" placeholder={`Fee ETB (default ${settings?.defaultPriceEtb||2500})`}/>
                    <label className="ap-checkbox"><input type="checkbox" name="emi"/> EMI accredited</label>
                    <label className="ap-checkbox"><input type="checkbox" name="published" defaultChecked/> Publish live</label>
                    <label className="ap-field-label">Cover Photo (optional)<input type="file" name="thumb" accept="image/*"/></label>
                    <button type="submit" className="ap-btn-save">+ Create Course</button>
                  </form>
                </div>
              )}

              {courseMsg&&(
                <div className={`ap-alert ${courseMsg.ok?'ap-alert-ok':'ap-alert-err'}`} style={{marginBottom:4}}>
                  {courseMsg.text}
                </div>
              )}

              {!managingCourse&&(
              <div className="ap-course-grid">
                {courses.filter(c=>!q||filt(c.title)).map(c=>(
                  <div key={c.id} className="ap-course-card">
                    {c.thumb&&<img src={`/files/${c.thumb}`} alt={c.title} style={{width:'100%',height:120,objectFit:'cover',borderRadius:'8px 8px 0 0',marginBottom:8}}/>}
                    <div className="ap-course-top">
                      <span className={`ap-pill ${c.published?'ap-pill-green':'ap-pill-gray'}`}>{c.published?'Live':'Draft'}</span>
                      <span className="ap-course-kind">{c.kind} {'\u00B7'} {c.price} ETB</span>
                    </div>
                    <div className="ap-course-title">{c.title}</div>
                    <div className="ap-list-sub" style={{marginBottom:12}}>
                      {c.lessonCount} lessons {'\u00B7'} Quiz: {c.quizCount} {'\u00B7'} T1:{c.examCounts[1]} T2:{c.examCounts[2]} T3:{c.examCounts[3]} Final:{c.examCounts[4]}
                    </div>
                    <div className="ap-course-metrics">
                      <div><strong>{c.learners}</strong><span>Learners</span></div>
                      <div><strong>{c.avg}%</strong><span>Avg Grade</span></div>
                      <div><strong>{c.certified}</strong><span>Certified</span></div>
                    </div>
                    {canTeach&&(
                      <div style={{display:'flex',gap:8,marginTop:14,paddingTop:12,borderTop:'1px solid var(--bk-border)',flexWrap:'wrap'}}>
                        <button type="button" disabled={courseBusy} className="ap-btn-reject" style={{flex:1,justifyContent:'center'}}
                          onClick={async()=>{
                            setCourseBusy(true);setCourseMsg(null);
                            try{
                              const res=await fetch(`/api/courses/${encodeURIComponent(c.id)}`,{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({published:!c.published})});
                              const d=await res.json();
                              if(res.ok){setCourseMsg({ok:true,text:`"${c.title}" ${c.published?'unpublished':'published'}.`});router.refresh();}
                              else setCourseMsg({ok:false,text:d.error||'Failed to update status.'});
                            }catch{setCourseMsg({ok:false,text:'Network error.'});}
                            finally{setCourseBusy(false);}
                          }}>
                          {c.published?'Unpublish':'Publish'}
                        </button>
                        <button type="button" className="ap-btn-save" style={{flex:1}} onClick={()=>{setSelectedCourseId(c.id);setManagingCourse(true);window.scrollTo({top:0,behavior:'smooth'});}}>Manage {'\u2192'}</button>
                        <button type="button" className="ap-btn-save" style={{flex:1,background:'#0891b2',borderColor:'#0891b2'}} onClick={()=>setEditCourse(c)}>Edit</button>
                        {me.role==='super'&&(
                          <button type="button" disabled={courseBusy} className="ap-btn-reject" style={{flex:1,justifyContent:'center',borderColor:'#dc2626',color:'#dc2626'}}
                            onClick={async()=>{
                              if(!confirm(`Delete "${c.title}" and all its lessons/questions?`))return;
                              setCourseBusy(true);setCourseMsg(null);
                              try{
                                const res=await fetch(`/api/courses/${encodeURIComponent(c.id)}`,{method:'DELETE'});
                                const d=await res.json();
                                if(res.ok){setCourseMsg({ok:true,text:d.message||`Deleted "${c.title}".`});if(selectedCourseId===c.id)setSelectedCourseId('');router.refresh();}
                                else setCourseMsg({ok:false,text:d.error||'Delete failed.'});
                              }catch{setCourseMsg({ok:false,text:'Failed to delete course.'});}
                              finally{setCourseBusy(false);}
                            }}>Delete</button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {courses.length===0&&<p className="ap-empty">No courses yet</p>}
              </div>
              )}

              {canTeach&&managingCourse&&selectedCourse&&(
                <div ref={manageRef} className="ap-overview-cols" style={{gridTemplateColumns:'repeat(2,1fr)',scrollMarginTop:80}}>
                  <div className="ap-panel" style={{gridColumn:'1 / -1'}}>
                    <div className="ap-panel-head">
                      <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
                        <button type="button" className="ap-dl-btn" onClick={()=>setManagingCourse(false)}>{'\u2190'} All Courses</button>
                        <span>Managing: {selectedCourse.title} <span className="ap-count-badge">{selectedCourse.lessons.length} lessons</span></span>
                      </div>
                      <div style={{display:'flex',gap:8}}>
                        <button type="button" className="ap-dl-btn" onClick={()=>setEditCourse(selectedCourse)}>Edit Course</button>
                        <select value={selectedCourse.id} onChange={e=>setSelectedCourseId(e.target.value)} style={{padding:'5px 10px',fontSize:12.5}}>
                          {courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
                        </select>
                      </div>
                    </div>
                    {selectedCourse.lessons.length===0
                      ?<p className="ap-empty">No lessons yet. Use "Add Lesson" below or upload a Course PDF.</p>
                      :<div style={{maxHeight:260,overflowY:'auto',display:'flex',flexDirection:'column',gap:6}}>
                        {selectedCourse.lessons.map(l=>(
                          <div key={l.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,padding:'8px 10px',border:'1px solid var(--fg-border)',borderRadius:8,background:'var(--fg-surface)'}}>
                            <div style={{fontSize:12.5}}>
                              <strong>M{l.module} {'\u00B7'} #{l.order}</strong> {l.title}
                              <span style={{color:'var(--fg-muted)',marginLeft:8}}>({l.topic})</span>
                            </div>
                            <button type="button" className="ap-dl-btn" style={{borderColor:'#dc2626',color:'#dc2626',fontSize:11,padding:'4px 8px'}}
                              disabled={courseBusy}
                              onClick={async()=>{
                                if(!confirm(`Delete lesson "${l.title}"?`))return;
                                setCourseBusy(true);setCourseMsg(null);
                                try{
                                  const fd=new FormData();fd.set('id',l.id);
                                  const res=await deleteLesson(fd);
                                  if(res?.ok){setCourseMsg({ok:true,text:res.message});router.refresh();}
                                  else setCourseMsg({ok:false,text:res?.error||'Failed to delete lesson.'});
                                }catch{setCourseMsg({ok:false,text:'Network error.'});}
                                finally{setCourseBusy(false);}
                              }}>Delete</button>
                          </div>
                        ))}
                      </div>}
                  </div>
                  <div className="ap-panel">
                    <div className="ap-panel-head">Add Lesson {'\u2014'} {selectedCourse.title}</div>
                    {lessonState?.error&&<div className="ap-alert ap-alert-err">{lessonState.error}</div>}
                    {lessonState?.ok&&<div className="ap-alert ap-alert-ok">{lessonState.message}</div>}
                    <form onSubmit={handleAddLesson} style={{display:'flex',flexDirection:'column',gap:10}}>
                      <input type="hidden" name="course" value={selectedCourse.id}/>
                      <div className="ap-form-two">
                        <select name="module">
                          <option value="1">Module 1</option>
                          <option value="2">Module 2</option>
                          <option value="3">Module 3</option>
                        </select>
                        <input name="order" type="number" min="1" defaultValue="1" placeholder="Order" required/>
                      </div>
                      <input name="topic" placeholder="Topic" required/>
                      <input name="subTopic" placeholder="Sub-Topic (optional)"/>
                      <input name="title" placeholder="Lesson title" required/>
                      <label className="ap-field-label">Video (MP4/WebM/MOV/MKV)
                        <input type="file" name="video" accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.avi"/>
                      </label>
                      <label className="ap-field-label">OR YouTube Video Link (optional)
                        <input name="videoUrl" type="url" placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."/>
                      </label>
                      {lessonPending&&uploadPct>0&&(
                        <div style={{width:'100%',height:8,borderRadius:99,background:'var(--fg-subtle)',overflow:'hidden'}}>
                          <div style={{width:`${uploadPct}%`,height:'100%',background:'#1546b8',transition:'width .15s ease'}}/>
                        </div>
                      )}
                      <label className="ap-field-label">Slides / Toolkit (PDF/DOCX/PPTX)
                        <input type="file" name="material"/>
                      </label>
                      <label className="ap-field-label">Google Doc / Slides URL (optional)
                        <input name="docUrl" type="url" placeholder="https://docs.google.com/document/d/.../edit"/>
                      </label>
                      <button type="submit" className="ap-btn-save" disabled={lessonPending}>
                        {lessonPending?'Uploading\u2026':'+ Add Lesson'}
                      </button>
                    </form>
                  </div>

                  <div className="ap-panel">
                    <div className="ap-panel-head">Add Question {'\u2014'} {selectedCourse.title}</div>
                    <form action={addQuestion} style={{display:'flex',flexDirection:'column',gap:10}}>
                      <select name="scope" required>
                        <optgroup label="Weighted Exam Banks">
                          {[1,2,3,4].map(k=>(
                            <option key={k} value={`${selectedCourse.id}:${k}`}>
                              {EXAM_LABELS[k]} {'\u2014'} {selectedCourse.examCounts[k]} questions
                            </option>
                          ))}
                        </optgroup>
                        {selectedCourse.lessons.length>0&&(
                          <optgroup label="Lesson Quizzes">
                            {selectedCourse.lessons.map(l=>(
                              <option key={l.id} value={l.id}>M{l.module} {'\u00B7'} {l.topic}: {l.title}</option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      <textarea name="text" rows="3" placeholder="Question text" required/>
                      <textarea name="options" rows="4" placeholder={'Option 1\nOption 2\nOption 3\nOption 4'} required/>
                      <input name="answer" type="number" min="1" placeholder="Correct option number" required/>
                      <button type="submit" className="ap-btn-save">+ Save Question</button>
                    </form>
                  </div>

                  <div className="ap-panel" style={{gridColumn:'1 / -1'}}>
                    <div className="ap-panel-head">Questions {'\u2014'} {selectedCourse.title} <span className="ap-count-badge">{selectedCourse.questions?.length||0}</span></div>
                    {selectedCourse.questions?.length===0&&<p className="ap-empty">No questions yet. Add manually or import from PDF.</p>}
                    {selectedCourse.questions?.map(q=>{
                      const sid=selectedCourse.id;
                      const scopeLabel=q.scope===sid+':1'?'Test 1':q.scope===sid+':2'?'Test 2':q.scope===sid+':3'?'Test 3':q.scope===sid+':4'?'Final':selectedCourse.lessons.find(l=>l.id===q.scope)?.title||q.scope;
                      return(
                        <div key={q.id} style={{padding:'10px 0',borderBottom:'1px solid var(--bk-border)',display:'flex',gap:10,alignItems:'flex-start'}}>
                          <div style={{flex:1}}>
                            <div style={{fontSize:13,fontWeight:500,marginBottom:4}}>{q.text}</div>
                            <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
                              {q.options?.map((o,i)=>(
                                <span key={i} style={{fontSize:12,padding:'2px 8px',borderRadius:4,background:i===q.answer?'#dcfce7':'var(--bk-bg)',border:'1px solid var(--bk-border)',color:i===q.answer?'#16a34a':'inherit'}}>
                                  {i===q.answer?'\u2713 ':''}{o}
                                </span>
                              ))}
                            </div>
                            <div style={{fontSize:11,color:'var(--bk-muted)',marginTop:4}}>{scopeLabel} {'\u00B7'} {q.source}</div>
                          </div>
                          <div style={{display:'flex',gap:6,flexShrink:0}}>
                            <button type="button" className="ap-btn-save" style={{padding:'4px 10px',fontSize:12}} onClick={()=>setEditQ(q)}>Edit</button>
                            <form action={deleteQuestion} style={{margin:0}}>
                              <input type="hidden" name="id" value={q.id}/>
                              <button type="submit" className="ap-btn-reject" style={{padding:'4px 10px',fontSize:12}}>Delete</button>
                            </form>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="ap-panel" style={{gridColumn:'1 / -1'}}>
                    <div className="ap-panel-head">Import Questions from PDF {'\u2014'} {selectedCourse.title}</div>
                    {pdfState?.error&&<div className="ap-alert ap-alert-err">{pdfState.error}</div>}
                    {pdfState?.ok&&<div className="ap-alert ap-alert-ok">{pdfState.message}</div>}
                    <form action={pdfAction} className="ap-form-grid">
                      <select name="scope" required>
                        <optgroup label="Weighted Exam Banks">
                          {[1,2,3,4].map(k=>(
                            <option key={k} value={`${selectedCourse.id}:${k}`}>
                              {EXAM_LABELS[k]} {'\u2014'} {selectedCourse.examCounts[k]} questions
                            </option>
                          ))}
                        </optgroup>
                        {selectedCourse.lessons.length>0&&(
                          <optgroup label="Lesson Quizzes">
                            {selectedCourse.lessons.map(l=>(
                              <option key={l.id} value={l.id}>M{l.module} {'\u00B7'} {l.topic}: {l.title}</option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                      <input type="file" name="pdf" accept="application/pdf,.pdf" required/>
                      <button type="submit" className="ap-btn-save" disabled={pdfPending}>
                        {pdfPending?'Extracting\u2026':'Extract & Import'}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* == LIVE CLASSES == */}
          {tab==='live'&&canTeach&&(
            <div style={{display:'flex',flexDirection:'column',gap:20}}>
              <div className="ap-panel" style={{background:'linear-gradient(135deg,#0b1c47 0%,#1546b8 100%)',color:'#fff',display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap',border:'none'}}>
                <div>
                  <div style={{fontWeight:800,fontSize:17,marginBottom:4}}>Dedicated Teacher Live Studio</div>
                  <div style={{fontSize:13,color:'rgba(226,232,240,.88)'}}>1. Select a class {'\u2192'} 2. View students currently online {'\u2192'} 3. Go Live instantly</div>
                </div>
                <a href="/live" style={{background:'#fff',color:'#0b1c47',padding:'10px 20px',borderRadius:10,fontWeight:800,textDecoration:'none',fontSize:13.5,flexShrink:0}}>
                  Open Live Studio {'\u2192'}
                </a>
              </div>
              <div className="ap-panel">
                <div className="ap-panel-head">Schedule Live Class</div>
                {liveState?.error&&<div className="ap-alert ap-alert-err">{liveState.error}</div>}
                {liveState?.ok&&<div className="ap-alert ap-alert-ok">{liveState.message}</div>}
                <MeetForm courses={courses} liveAction={liveAction} livePending={livePending}/>
              </div>

              <div className="ap-panel">
                <div className="ap-panel-head">Live Sessions <span className="ap-count-badge">{liveClasses.length}</span></div>
                {liveClasses.length===0
                  ?<p className="ap-empty">No live classes yet.</p>
                  :<div className="ap-approval-list">
                    {liveClasses.filter(lc=>!q||filt(lc.title)||filt(lc.courseTitle)).map(lc=>(
                      <div key={lc.id} className="ap-approval-row" style={{alignItems:'flex-start',gap:14}}>
                        {lc.thumb
                          ?<img src={`/files/${lc.thumb}`} alt="" style={{width:72,height:56,objectFit:'cover',borderRadius:8,flexShrink:0,border:'1px solid var(--bk-border)'}}/>
                          :<div style={{width:72,height:56,borderRadius:8,background:'linear-gradient(135deg,rgba(99,102,241,0.2),rgba(139,92,246,0.2))',border:'1px solid var(--bk-border)',display:'grid',placeItems:'center',flexShrink:0}}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
                          </div>}
                        <div className="ap-approval-info">
                          <div className="ap-list-name">{lc.title}</div>
                          <div className="ap-list-sub">{lc.courseTitle}{lc.when?` \u00B7 ${lc.when}`:''}</div>
                          {lc.note&&<div className="ap-list-sub" style={{fontStyle:'italic'}}>{lc.note}</div>}
                          <a href={lc.type==='builtin'?`/meet/${lc.id}`:lc.link} target="_blank" rel="noopener noreferrer" className="ap-dl-btn" style={{marginTop:6}}>
                            {lc.type==='builtin'?'Open Meet Room':'Join External Link'}
                          </a>
                        </div>
                        <div className="ap-approval-actions">
                          <span className={`ap-pill ${lc.status==='live'?'ap-pill-red':lc.status==='scheduled'?'ap-pill-blue':'ap-pill-gray'}`}>
                            {lc.status==='live'?'LIVE NOW':lc.status}
                          </span>
                          <form action={setLiveClassStatus} style={{margin:0}}>
                            <input type="hidden" name="id" value={lc.id}/>
                            <input type="hidden" name="status" value={lc.status==='live'?'ended':'live'}/>
                            <button type="submit" className={lc.status==='live'?'ap-btn-reject':'ap-btn-approve'}>
                              {lc.status==='live'?'End':'Go Live'}
                            </button>
                          </form>
                          <button type="button" className="ap-btn-save" onClick={()=>setEditLive(lc)}>Edit</button>
                          <form action={deleteLiveClass} style={{margin:0}}>
                            <input type="hidden" name="id" value={lc.id}/>
                            <button type="submit" className="ap-btn-reject" onClick={e=>{if(!confirm('Delete this session?'))e.preventDefault();}}>Delete</button>
                          </form>
                        </div>
                      </div>
                    ))}
                  </div>}
              </div>

              <div className="ap-panel">
                <div className="ap-panel-head">Student Progress <span className="ap-count-badge">{studentProgress.length}</span></div>
                <div className="ap-table-wrap">
                  <table className="ap-table">
                    <thead><tr><th>Student</th><th>Course</th><th>Lessons</th><th>T1/T2/T3/Final</th><th>Total</th><th>Certificate</th></tr></thead>
                    <tbody>
                      {studentProgress.filter(s=>!q||filt(s.userName)||filt(s.courseTitle)).map(s=>(
                        <tr key={s.id}>
                          <td><div className="ap-list-name">{s.userName}</div><div className="ap-list-sub">{s.userEmail}</div></td>
                          <td>{s.courseTitle}</td>
                          <td>{s.doneLessons}/{s.totalLessons}</td>
                          <td><code className="ap-mono">{s.best[1]??'\u2014'}/{s.best[2]??'\u2014'}/{s.best[3]??'\u2014'}/{s.best[4]??'\u2014'}</code></td>
                          <td><strong>{s.totalScore}%</strong></td>
                          <td>{s.certified
                            ?<a href={`/certificate/${s.serial}`} className="ap-pill ap-pill-green">Issued</a>
                            :<span className="ap-pill ap-pill-gray">In progress</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {studentProgress.length===0&&<p className="ap-empty">No approved students yet.</p>}
                </div>
              </div>
            </div>
          )}

          {/* == USERS & STAFF == */}
          {tab==='users'&&(
            <div style={{display:'flex',flexDirection:'column',gap:20}}>
              {me.role==='super'&&(
                <div className="ap-panel">
                  <div className="ap-panel-head">Create Staff Account</div>
                  {staffState?.error&&<div className="ap-alert ap-alert-err">{staffState.error}</div>}
                  {staffState?.ok&&<div className="ap-alert ap-alert-ok">{staffState.message}</div>}
                  <form action={staffAction} className="ap-form-grid">
                    <input name="name" placeholder="Full name" required/>
                    <input name="email" type="email" placeholder="Email" required/>
                    <input name="phone" placeholder="Phone"/>
                    <input name="password" type="password" minLength={8} placeholder="Password (min 8)" required/>
                    <select name="role" defaultValue="instructor">
                      <option value="instructor">Teacher / Instructor</option>
                      <option value="approver">Admin / Finance Approver</option>
                    </select>
                    <button type="submit" className="ap-btn-save" disabled={staffPending}>
                      {staffPending?'Creating\u2026':'+ Create Staff'}
                    </button>
                  </form>
                </div>
              )}
              <div className="ap-panel">
                <div className="ap-panel-head">Users <span className="ap-count-badge">{users.length}</span></div>
                <div className="ap-table-wrap">
                  <table className="ap-table">
                    <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th>{me.role==='super'&&<th>Change Role</th>}</tr></thead>
                    <tbody>
                      {users.filter(u=>!q||filt(u.name)||filt(u.email)).map(u=>(
                        <tr key={u.id}>
                          <td><div className="ap-list-name">{u.name||'\u2014'}</div></td>
                          <td><div className="ap-list-sub">{u.email}</div></td>
                          <td><span className="ap-pill ap-pill-blue">{u.role}</span></td>
                          <td><span className={`ap-pill ${u.verified?'ap-pill-green':'ap-pill-gray'}`}>{u.verified?'Verified':'Pending'}</span></td>
                          {me.role==='super'&&(
                            <td>
                              <form action={setRole} className="ap-role-form">
                                <input type="hidden" name="id" value={u.id}/>
                                <select name="role" defaultValue={u.role}>
                                  <option value="trainee">trainee</option>
                                  <option value="instructor">instructor</option>
                                  <option value="approver">approver</option>
                                </select>
                                <button className="ap-btn-save">Save</button>
                              </form>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* == CERTIFICATES == */}
          {tab==='certs'&&<CertsTab certs={certs} q={q} me={me} IC={IC} filt={filt}/>}

          {/* == CERT REQUESTS == */}
          {tab==='cert_requests'&&(
            <div className="ap-panel">
              <div className="ap-panel-head">Certificate Requests <span className="ap-count-badge">{certRequests.filter(r=>r.status==='pending').length} pending</span></div>
              <div className="ap-approval-list">
                {certRequests.filter(r=>!q||filt(r.userName)||filt(r.courseTitle)).length===0
                  ?<p className="ap-empty">No certificate requests</p>
                  :certRequests.filter(r=>!q||filt(r.userName)||filt(r.courseTitle)).map(r=>{
                    const issued=certs.find(c=>c.uid===r.uid&&c.course===r.course);
                    return(
                    <div key={r.id} className="ap-approval-row">
                      <Avatar name={r.userName} size="md"/>
                      <div className="ap-approval-info">
                        <div className="ap-list-name">{r.userName}</div>
                        <div className="ap-list-sub">{r.courseTitle} {'\u00B7'} Score: {r.score}%</div>
                        <div className="ap-list-sub">Requested: {new Date(r.requestedAt).toLocaleDateString()}</div>
                      </div>
                      <div className="ap-approval-actions" style={{flexDirection:'column',alignItems:'flex-end',gap:8}}>
                        <span className={PILL[r.status]||'ap-pill ap-pill-gray'}>{r.status}</span>
                        {r.status==='pending'&&(
                          <div className="ap-action-btns">
                            <form action={approveCertRequest} style={{margin:0}}>
                              <input type="hidden" name="id" value={r.id}/>
                              <input type="hidden" name="action" value="approve"/>
                              <button type="submit" className="ap-btn-approve">{IC.check} Issue Certificate</button>
                            </form>
                            <form action={approveCertRequest} style={{margin:0}}>
                              <input type="hidden" name="id" value={r.id}/>
                              <input type="hidden" name="action" value="reject"/>
                              <button type="submit" className="ap-btn-reject">{IC.x} Reject</button>
                            </form>
                          </div>
                        )}
                        {r.status==='approved'&&issued&&(
                          <a href={`/certificate/${issued.serial}`} target="_blank" rel="noopener noreferrer" className="ap-dl-btn">
                            {IC.download} View Certificate
                          </a>
                        )}
                        {r.status==='approved'&&!issued&&(
                          <form action={approveCertRequest} style={{margin:0}}>
                            <input type="hidden" name="id" value={r.id}/>
                            <input type="hidden" name="action" value="approve"/>
                            <button type="submit" className="ap-btn-approve">{IC.check} Issue Certificate</button>
                          </form>
                        )}
                      </div>
                    </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* == CONSULTANCY == */}
          {tab==='consults'&&(
            <div className="ap-panel">
              <div className="ap-panel-head">Consultancy Requests <span className="ap-count-badge">{consults.length}</span></div>
              {consults.filter(c=>!q||filt(c.userName)||filt(c.service)).map(c=>(
                <div key={c.id} className="ap-consult-row" style={{flexDirection:'column',alignItems:'stretch',gap:12}}>
                  <div style={{display:'flex',alignItems:'flex-start',gap:12}}>
                    <Avatar name={c.userName}/>
                    <div className="ap-list-info" style={{flex:1}}>
                      <div className="ap-list-name">{c.service}</div>
                      <div className="ap-list-sub">{c.userName}{c.when?` \u00B7 ${c.when}`:''}</div>
                      <div className="ap-list-sub" style={{marginTop:3,whiteSpace:'normal'}}>{c.details}</div>
                    </div>
                    <span className={PILL[c.status]||'ap-pill ap-pill-gray'}>{c.status}</span>
                  </div>
                  {canTeach&&(
                    <form action={advise} className="ap-form-grid">
                      <input type="hidden" name="id" value={c.id}/>
                      <select name="status" defaultValue={c.status}>
                        <option value="submitted">submitted</option>
                        <option value="scheduled">scheduled</option>
                        <option value="delivered">delivered</option>
                      </select>
                      <input name="when" type="datetime-local" defaultValue={c.when||''}/>
                      <input name="link" placeholder="Meeting link" defaultValue={c.link||''}/>
                      <input name="note" placeholder="Advisory note" defaultValue={c.note||''}/>
                      <input type="file" name="file"/>
                      <button type="submit" className="ap-btn-save">Update</button>
                    </form>
                  )}
                </div>
              ))}
              {consults.length===0&&<p className="ap-empty">No consultancy requests</p>}
            </div>
          )}

          {/* == SETTINGS == */}
          {tab==='settings'&&me.role==='super'&&(
            <div className="ap-overview-cols" style={{gridTemplateColumns:'1.4fr 1fr'}}>
              <div className="ap-panel">
                <div className="ap-panel-head">Platform Settings</div>
                <form action={saveSettings} style={{display:'flex',flexDirection:'column',gap:12}}>
                  <label className="ap-field-label">Platform Name
                    <input name="platformName" defaultValue={settings?.platformName||'Universal LMS'} required/>
                  </label>
                  <label className="ap-field-label">Organization Subtitle
                    <input name="subtitle" defaultValue={settings?.subtitle||''}/>
                  </label>
                  <div className="ap-form-two">
                    <label className="ap-field-label">Support Email
                      <input name="supportEmail" type="email" defaultValue={settings?.supportEmail||''}/>
                    </label>
                    <label className="ap-field-label">Support Phone
                      <input name="supportPhone" defaultValue={settings?.supportPhone||''}/>
                    </label>
                  </div>
                  <label className="ap-field-label">Head Office Address
                    <input name="headOffice" defaultValue={settings?.headOffice||''}/>
                  </label>
                  <div className="ap-form-two">
                    <label className="ap-field-label">Default Fee (ETB)
                      <input name="defaultPriceEtb" type="number" min="0" defaultValue={settings?.defaultPriceEtb??2500}/>
                    </label>
                    <label className="ap-field-label">Pass Mark (%)
                      <input name="passMark" type="number" min="1" max="100" defaultValue={settings?.passMark??60}/>
                    </label>
                  </div>
                  <div className="ap-form-two">
                    <label className="ap-field-label">Test Duration (min)
                      <input name="testDurationMin" type="number" min="5" defaultValue={settings?.testDurationMin??30}/>
                    </label>
                    <label className="ap-field-label">Final Exam Duration (min)
                      <input name="finalExamDurationMin" type="number" min="10" defaultValue={settings?.finalExamDurationMin??60}/>
                    </label>
                  </div>
                  <label className="ap-checkbox">
                    <input type="checkbox" name="allowSelfRegister" defaultChecked={settings?.allowSelfRegister!==false}/>
                    Allow public self-registration
                  </label>
                  <button type="submit" className="ap-btn-save">Save Settings</button>
                </form>
              </div>

              <div className="ap-panel">
                <div className="ap-panel-head">Payment Gateway (SantimPay)</div>
                <div style={{display:'flex',flexDirection:'column',gap:10}}>
                  {[
                    {label:'Merchant ID',ok:gatewayStatus?.santimpayMerchantId},
                    {label:'Webhook Public Key',ok:gatewayStatus?.santimpayPublicKey},
                    {label:'API Private Key',ok:gatewayStatus?.santimpayPrivateKey},
                  ].map(({label,ok})=>(
                    <div key={label} className="ap-list-row">
                      <span className="ap-list-name">{label}</span>
                      <span className={`ap-pill ${ok?'ap-pill-green':'ap-pill-amber'}`}>{ok?'Configured':'Missing'}</span>
                    </div>
                  ))}
                  <div className="ap-list-row">
                    <span className="ap-list-name">Base URL</span>
                    <code className="ap-mono">{gatewayStatus?.santimpayBaseUrl}</code>
                  </div>
                  <div className="ap-list-row">
                    <span className="ap-list-name">Webhook Path</span>
                    <code className="ap-mono">/api/payments/santimpay/webhook</code>
                  </div>
                </div>
                {settings?.updatedAt&&(
                  <p className="ap-empty" style={{marginTop:14}}>Last updated: {new Date(settings.updatedAt).toLocaleString()}</p>
                )}
              </div>
            </div>
          )}

          {/* == ACCOUNT == */}
          {tab==='account'&&(
            <div className="ap-overview-cols ap-two-col">
              <div className="ap-panel">
                <div className="ap-panel-head">Profile Settings</div>
                {profileState?.error&&<div className="ap-alert ap-alert-err">{profileState.error}</div>}
                {profileState?.ok&&<div className="ap-alert ap-alert-ok">{profileState.message}</div>}
                <form action={profileAction} style={{display:'flex',flexDirection:'column',gap:12}}>
                  <label className="ap-field-label">Full Name<input name="name" defaultValue={me.name||''} required/></label>
                  <label className="ap-field-label">Email<input name="email" defaultValue={me.email||''} required/></label>
                  <label className="ap-field-label">Phone<input name="phone" defaultValue={me.phone||''} placeholder="09-XX-XX-XX-XX"/></label>
                  <label className="ap-field-label">Role<input value={me.role} readOnly disabled/></label>
                  <button type="submit" className="ap-btn-save" disabled={profilePending}>{profilePending?'Saving\u2026':'Update Profile'}</button>
                </form>
              </div>
              <div className="ap-panel">
                <div className="ap-panel-head">Change Password</div>
                {pwState?.error&&<div className="ap-alert ap-alert-err">{pwState.error}</div>}
                {pwState?.ok&&<div className="ap-alert ap-alert-ok">{pwState.message}</div>}
                <form action={pwAction} style={{display:'flex',flexDirection:'column',gap:12}}>
                  <label className="ap-field-label">Current Password<input name="currentPassword" type="password" autoComplete="current-password" required/></label>
                  <label className="ap-field-label">New Password (min 8)<input name="newPassword" type="password" minLength={8} autoComplete="new-password" required/></label>
                  <label className="ap-field-label">Confirm New Password<input name="confirmPassword" type="password" minLength={8} autoComplete="new-password" required/></label>
                  <button type="submit" className="ap-btn-save" disabled={pwPending}>{pwPending?'Updating\u2026':'Change Password'}</button>
                </form>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* == EDIT QUESTION MODAL == */}
      {editQ&&(
        <div className="ap-modal-backdrop" onClick={()=>setEditQ(null)} role="dialog" aria-modal="true">
          <div className="ap-modal-card" onClick={ev=>ev.stopPropagation()} style={{maxWidth:520}}>
            <div className="ap-modal-head">
              <div className="ap-list-name" style={{fontSize:15}}>Edit Question</div>
              <button type="button" className="ap-nav-toggle" onClick={()=>setEditQ(null)}>{IC.x}</button>
            </div>
            <div className="ap-modal-body" style={{padding:'16px 20px'}}>
              {editQState?.error&&<div className="ap-alert ap-alert-err" style={{marginBottom:10}}>{editQState.error}</div>}
              <form action={async(fd)=>{await editQAction(fd);setEditQ(null);}} style={{display:'flex',flexDirection:'column',gap:10}}>
                <input type="hidden" name="id" value={editQ.id}/>
                <label className="ap-field-label">Question Text
                  <textarea name="text" rows="3" defaultValue={editQ.text} required style={{resize:'vertical'}}/>
                </label>
                <label className="ap-field-label">Options (one per line)
                  <textarea name="options" rows="4" defaultValue={editQ.options?.join('\n')} required style={{resize:'vertical'}}/>
                </label>
                <label className="ap-field-label">Correct Option Number (1 = first)
                  <input name="answer" type="number" min="1" max={editQ.options?.length||4} defaultValue={(editQ.answer??0)+1} required/>
                </label>
                <button type="submit" className="ap-btn-save" disabled={editQPending}>
                  {editQPending?'Saving\u2026':'Save Changes'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {editLive&&<EditLiveModal lc={editLive} onClose={()=>setEditLive(null)}/>}

      {editCourse&&(
        <div className="ap-modal-backdrop" onClick={()=>setEditCourse(null)} role="dialog" aria-modal="true">
          <div className="ap-modal-card" onClick={e=>e.stopPropagation()} style={{maxWidth:480}}>
            <div className="ap-modal-head">
              <div className="ap-list-name" style={{fontSize:15}}>Edit Course</div>
              <button type="button" className="ap-nav-toggle" onClick={()=>setEditCourse(null)}>{'\u2715'}</button>
            </div>
            <div className="ap-modal-body" style={{padding:'16px 20px'}}>
              <form onSubmit={async(ev)=>{
                ev.preventDefault();
                setCourseBusy(true);setCourseMsg(null);
                try{
                  const fd=new FormData(ev.currentTarget);
                  const res=await fetch(`/api/courses/${encodeURIComponent(editCourse.id)}`,{method:'PATCH',body:fd});
                  const d=await res.json();
                  if(res.ok){setCourseMsg({ok:true,text:d.message||`Updated "${editCourse.title}".`});setEditCourse(null);router.refresh();}
                  else setCourseMsg({ok:false,text:d.error||'Update failed.'});
                }catch{setCourseMsg({ok:false,text:'Failed to update course.'});}
                finally{setCourseBusy(false);}
              }} style={{display:'flex',flexDirection:'column',gap:10}}>
                <input type="hidden" name="id" value={editCourse.id}/>
                <label className="ap-field-label">Title<input name="title" defaultValue={editCourse.title} required/></label>
                <label className="ap-field-label">Type
                  <select name="kind" defaultValue={editCourse.kind}>
                    <option value="training">Short-term training</option>
                    <option value="consultancy">Consultancy</option>
                  </select>
                </label>
                <label className="ap-field-label">Fee (ETB)<input name="price" type="number" min="0" defaultValue={editCourse.price}/></label>
                <label className="ap-checkbox"><input type="checkbox" name="emi" defaultChecked={editCourse.emi}/> EMI accredited</label>
                <label className="ap-checkbox"><input type="checkbox" name="published" defaultChecked={editCourse.published}/> Published</label>
                <label className="ap-field-label">Cover Photo
                  {editCourse.thumb&&<img src={`/files/${editCourse.thumb}`} alt="" style={{width:'100%',height:100,objectFit:'cover',borderRadius:6,marginBottom:6}}/>}
                  <input type="file" name="thumb" accept="image/*"/>
                </label>
                <button type="submit" className="ap-btn-save" disabled={courseBusy}>{courseBusy?'Saving\u2026':'Save Changes'}</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {previewEnroll&&(
        <div className="ap-modal-backdrop" onClick={()=>setPreviewEnroll(null)} role="dialog" aria-modal="true">
          <div className="ap-modal-card" onClick={ev=>ev.stopPropagation()}>
            <div className="ap-modal-head">
              <div>
                <div className="ap-list-name" style={{fontSize:15}}>{previewEnroll.userName} {'\u2014'} {previewEnroll.courseTitle}</div>
                <div className="ap-list-sub">{previewEnroll.userEmail}</div>
              </div>
              <button type="button" className="ap-nav-toggle" onClick={()=>setPreviewEnroll(null)}>{IC.x}</button>
            </div>
            <div className="ap-modal-body">
              {/\.pdf$/i.test(previewEnroll.receipt||'')
                ?<iframe src={`/files/${previewEnroll.receipt}`} title="Receipt PDF" className="ap-receipt-frame"/>
                :<img src={`/files/${previewEnroll.receipt}`} alt="Receipt" className="ap-receipt-img"/>}
            </div>
            <div className="ap-modal-foot">
              <a href={`/files/${previewEnroll.receipt}`} target="_blank" rel="noopener noreferrer" className="ap-dl-btn">
                {IC.download} Open in New Tab
              </a>
              {previewEnroll.status==='pending'&&(()=>{
                let noteVal=previewEnroll.adminNote||'';
                return(
                  <div className="ap-action-btns" style={{flexWrap:'wrap',marginLeft:'auto'}}>
                    <input placeholder="Remark (optional)" defaultValue={noteVal} onChange={ev=>noteVal=ev.target.value} style={{width:170,padding:'6px 10px',fontSize:12.5}}/>
                    <button type="button" className="ap-btn-approve" disabled={isPending}
                      onClick={()=>{handleApprove(previewEnroll.id,'approved',noteVal);setPreviewEnroll(null);}}>
                      {IC.check} Approve
                    </button>
                    <button type="button" className="ap-btn-reject" disabled={isPending}
                      onClick={()=>{handleApprove(previewEnroll.id,'rejected',noteVal);setPreviewEnroll(null);}}>
                      {IC.x} Reject
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
