import {need} from '@/lib/auth';
import {all} from '@/lib/db';
import {lessons,EXAM} from '@/lib/course';
import {addCourse,publish,addLesson,addQuestion} from '../actions';

export default async function TeachPage(){
  await need('instructor');
  const courses=await all('course');

  const coursesWithLessons=await Promise.all(courses.map(async c=>({
    ...c, lessons: await lessons(c.id),
  })));

  return(
    <>
      <section className="page-header">
        <div className="container">
          <h1>Instructor &amp; Curriculum Studio</h1>
          <p>Stage 4 &amp; 5 Authoring — Structure courses into Modules, Topics, and Sub-Topics, upload HD videos &amp; toolkits, and build 20/20/20/40 exam banks.</p>
        </div>
      </section>

      <div className="page-shell">
        <div className="container" style={{display:'flex',flexDirection:'column',gap:24}}>
          <form className="card" action={addCourse}>
            <h2 style={{margin:'0 0 14px',color:'var(--navy)',fontSize:'1.25rem'}}>Create New Course</h2>
            <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}>
              <input name="title" placeholder="New course title" required style={{flex:2,minWidth:220}}/>
              <select name="kind" style={{flex:1,minWidth:170}}>
                <option value="training">Short-term training</option>
                <option value="consultancy">Consultancy</option>
              </select>
              <label style={{display:'inline-flex',alignItems:'center',fontWeight:700,fontSize:13.5,color:'var(--navy)'}}>
                <input type="checkbox" name="emi"/> EMI accredited
              </label>
              <button type="submit" className="btn btn-orange">Add Course</button>
            </div>
          </form>

          {coursesWithLessons.map(c=>(
            <details className="card-details" key={c.id}>
              <summary style={{cursor:'pointer',fontWeight:800,fontSize:'1.1rem',color:'var(--navy)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <span>{c.title}</span>
                <span className={`pill ${c.published?'pill-approved':'pill-pending'}`}>{c.published?'Published':'Draft'}</span>
              </summary>

              <div style={{marginTop:18,paddingTop:18,borderTop:'1px solid var(--line)'}}>
                <form action={publish} style={{marginBottom:20}}>
                  <input type="hidden" name="id" value={c.id}/>
                  <button type="submit" className={`btn ${c.published?'btn-outline':'btn-royal'} btn-sm`}>
                    {c.published?'Unpublish Course':'Publish Course to Catalog'}
                  </button>
                </form>

                <div className="grid-2">
                  <form action={addLesson} className="card" style={{background:'var(--surface-alt)'}}>
                    <h4 style={{margin:'0 0 12px',color:'var(--navy)'}}>Add Lesson or Topic Test</h4>
                    <input type="hidden" name="course" value={c.id}/>
                    <div className="grid-2" style={{gap:10}}>
                      <div className="field">
                        <label>Module</label>
                        <select name="module">{[1,2,3].map(n=><option key={n} value={n}>Module {n}</option>)}</select>
                      </div>
                      <div className="field">
                        <label>Order in Module</label>
                        <input type="number" name="order" placeholder="e.g. 1" required/>
                      </div>
                    </div>
                    <div className="field"><label>Topic</label><input name="topic" placeholder="Topic name" required/></div>
                    <div className="field"><label>Sub-Topic Title</label><input name="title" placeholder="Sub-topic title" required/></div>
                    <div className="field"><label>Video</label><input type="file" name="video" accept="video/mp4,video/webm"/></div>
                    <div className="field"><label>Slides or Toolkit</label><input type="file" name="material"/></div>
                    <button type="submit" className="btn btn-royal btn-sm">Add Lesson</button>
                  </form>

                  <form action={addQuestion} className="card" style={{background:'var(--surface-alt)'}}>
                    <h4 style={{margin:'0 0 12px',color:'var(--navy)'}}>Add Question to Bank</h4>
                    <div className="field">
                      <label>Target Lesson Quiz or Weighted Exam</label>
                      <select name="scope">
                        {c.lessons.map(l=><option key={l.id} value={l.id}>Quiz: {l.topic}: {l.title}</option>)}
                        {[1,2,3,4].map(k=><option key={k} value={`${c.id}:${k}`}>{EXAM[k]} bank</option>)}
                      </select>
                    </div>
                    <div className="field"><label>Question</label><textarea name="text" rows={3} required/></div>
                    <div className="field"><label>Options (one per line)</label><textarea name="options" rows={4} placeholder={"Option 1\nOption 2\nOption 3\nOption 4"} required/></div>
                    <div className="field"><label>Correct Option Number (1-based)</label><input name="answer" type="number" min="1" placeholder="1" required/></div>
                    <button type="submit" className="btn btn-orange btn-sm">Add Question</button>
                  </form>
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
