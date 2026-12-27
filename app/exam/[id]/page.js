import {notFound} from 'next/navigation';
import {need} from '@/lib/auth';
import {get} from '@/lib/db';
import {EXAM,WEIGHT} from '@/lib/course';
import {submitExam} from '../../actions';
import Timer from './client';

export default async function ExamPage({params}){
  const u=await need();
  const a=await get('attempt',(await params).id);
  if(!a||a.uid!==u.id||a.score!=null)notFound();

  const questions=await Promise.all(a.ids.map(i=>get('question',i)));
  const course=await get('course',a.course);

  return(
    <>
      <section className="page-header" style={{padding:'26px 0'}}>
        <div className="container">
          <span className="topbar-badge" style={{marginBottom:6,display:'inline-block'}}>Weighted Evaluation • {WEIGHT[a.k]}% of Final Grade</span>
          <h1>{EXAM[a.k]}</h1>
          <p>{course?.title} — Auto-graded upon submission or timer expiration.</p>
        </div>
      </section>

      <div className="page-shell"><div className="container" style={{maxWidth:820}}>
        <Timer end={a.end}/>
        <form id="exam" action={submitExam}>
          <input type="hidden" name="id" value={a.id}/>
          {questions.map((q,idx)=>{
            if(!q)return null;
            return(
              <fieldset key={q.id}>
                <legend>Question {idx+1}: {q.text}</legend>
                {q.options.map((o,n)=>(
                  <label className="radio-option" key={n}>
                    <input type="radio" name={q.id} value={n} required/><span>{o}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
          <button type="submit" className="btn btn-orange btn-lg">Submit {EXAM[a.k]}</button>
        </form>
      </div></div>
    </>
  );
}
