import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {LearningState} from '../../../packages/chess-learn/src/state.ts';
import type {Answer} from '../../../packages/chess-learn/src/objectives.ts';
import {skill} from '../../../packages/chess-learn/src/graph.ts';
import {ActiveClock,academyDose,skillEvidence} from '../../../packages/chess-learn/src/p07-measure.ts';
import {STUDY_VERSION,BANDS,MAX_ITEM_MS,activeAssessment,currentItem,exportSummary,nextWave,parseAssignment,replay,waveSummary} from '../../../packages/chess-learn/src/p07-state.ts';
import type {Band,Profile,Record as StudyRecord,Draft} from '../../../packages/chess-learn/src/p07-state.ts';
import {FORM_SIZE,WAVE_IDS} from '../../../packages/chess-learn/src/p07-forms.ts';
import type {Wave} from '../../../packages/chess-learn/src/p07-forms.ts';
import {loadStudy,enrollStudy,commitStudy,studyRef,deleteStudy} from './study-idb.ts';
import {Brand,Piece,useAppearance} from './appearance.tsx';
import {ExerciseBoard} from './ExerciseBoard.tsx';
import './evaluation.css';
const names:Record<Wave,string>={baseline:'خط الأساس',post:'بعد 4 أسابيع',retention4:'احتفاظ +4 أسابيع',retention8:'احتفاظ +8 أسابيع',retention12:'احتفاظ +12 أسبوعاً'};
const bands:Record<Band,string>={beginner:'مبتدئ',intermediate:'متوسط',advanced:'متقدم',unknown:'غير محدد'};
const fmt=(t:number)=>new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(t));
const mins=(ms:number)=>(ms/60000).toLocaleString('ar',{maximumFractionDigits:1});
const foreground=()=>document.visibilityState==='visible'&&document.hasFocus();
function saveFile(name:string,value:unknown){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
type ContextCounts={lab:{done:number;success:number}|null;notebook:{cards:number;due:number;transfer:number}|null};
export function Evaluation({theme,learning,onBack}:{theme:string;learning:LearningState;onBack:()=>void}){
 const {cue}=useAppearance(),[record,setRecord]=useState<StudyRecord|null>(null),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[now,setNow]=useState(Date.now());
 const [band,setBand]=useState<Band>('unknown'),[pilot,setPilot]=useState(false),[code,setCode]=useState(''),[consent,setConsent]=useState(false),[confirmAction,setConfirmAction]=useState<'delete'|'withdraw'|null>(null),[paused,setPaused]=useState(false);
 const [counts,setCounts]=useState<ContextCounts>({lab:null,notebook:null});
 const ref=useRef<StudyRecord|null>(null),working=useRef(false),mounted=useRef(true),clock=useRef<{key:string;timer:ActiveClock}|null>(null);
 const state=useMemo(()=>record?replay(record):null,[record]),active=state?activeAssessment(state):null,it=state&&!state.withdrawn?currentItem(state):null;
 const key=active&&it&&!paused?active.wave+':'+it.id:null;
 const evidence=useMemo(()=>skillEvidence(learning),[learning]),total=useMemo(()=>academyDose(learning,0,Number.MAX_SAFE_INTEGER),[learning]);
 function put(r:StudyRecord|null){ref.current=r;if(mounted.current){setRecord(r);setLoaded(true);setNow(Date.now())}}
 async function load(){if(working.current)return;working.current=true;setBusy(true);setError('');try{put(await loadStudy())}catch(e){if(mounted.current)setError('تعذر استرجاع القياس. لم تُحذف البيانات: '+String(e))}finally{working.current=false;if(mounted.current)setBusy(false)}}
 useEffect(()=>{mounted.current=true;void load();
  const refresh=setInterval(()=>setNow(Date.now()),30000);
  void import('./lab-idb.ts').then(m=>m.readLab()).then(async b=>{const {inspect}=await import('../../../packages/chess-learn/src/p06-state.ts');const entries=[...b.history,...(b.active&&inspect(b.active).status!=='playing'?[b.active]:[])];if(mounted.current)setCounts(c=>({...c,lab:{done:entries.length,success:entries.filter(r=>inspect(r).status==='success').length}}))}).catch(()=>{});
  void import('./review-idb.ts').then(m=>m.readBook()).then(b=>{if(mounted.current)setCounts(c=>({...c,notebook:{cards:b.entries.length,due:b.entries.filter(e=>e.dueAt<=Date.now()).length,transfer:b.entries.reduce((n,e)=>n+e.attempts.filter(a=>a.kind==='transfer'&&a.correct).length,0)}}))}).catch(()=>{});
  return()=>{mounted.current=false;clearInterval(refresh)}
 },[]);
 async function perform(draft:Draft,at=Date.now()):Promise<boolean>{
  const r=ref.current;if(!r||working.current)return false;
  working.current=true;setBusy(true);setError('');
  try{const next=await commitStudy(studyRef(r),{...draft,at,id:crypto.randomUUID(),revision:r.events.length});put(next);return true}
  catch(e){if(mounted.current)setError('تعذر تثبيت العملية؛ استرجع المحفوظ دون استبدال إجابة سابقة: '+String(e));return false}
  finally{working.current=false;if(mounted.current)setBusy(false)}
 }
 function elapsed(){const a=ref.current?activeAssessment(replay(ref.current)):null,t=clock.current?.timer;if(!a||!t)return 0;return Math.max(0,Math.min(MAX_ITEM_MS-a.pendingMs,t.sample(performance.now(),foreground())))}
 async function checkpoint():Promise<boolean>{
  const r=ref.current;if(!r||working.current)return false;const s=replay(r),a=activeAssessment(s),q=currentItem(s),c=clock.current;if(!a||!q||s.withdrawn||!c)return true;
  const ms=elapsed();if(!ms)return true;const ok=await perform({type:'checkpoint',wave:a.wave,itemId:q.id,ms});if(ok&&clock.current===c)c.timer.consume(ms);return ok
 }
 useEffect(()=>{
  if(!key){clock.current=null;return}clock.current={key,timer:new ActiveClock(performance.now(),foreground())};
  const changed=()=>{const c=clock.current;if(c?.key===key)c.timer.sample(performance.now(),foreground());if(!foreground())void checkpoint()};
  const timer=setInterval(()=>{if(clock.current?.key===key&&!working.current)void checkpoint()},12000);
  document.addEventListener('visibilitychange',changed);window.addEventListener('blur',changed);window.addEventListener('focus',changed);window.addEventListener('pagehide',changed);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',changed);window.removeEventListener('blur',changed);window.removeEventListener('focus',changed);window.removeEventListener('pagehide',changed);clock.current=null}
 },[key]);
 async function enroll(){
  if(!consent||working.current)return;working.current=true;setBusy(true);setError('');
  try{const p:Profile=pilot?{...parseAssignment(code),mode:'pilot',createdAt:Date.now(),consentVersion:STUDY_VERSION}:{id:crypto.randomUUID(),band,rotation:crypto.getRandomValues(new Uint32Array(1))[0]!%5,mode:'personal',arm:null,createdAt:Date.now(),consentVersion:STUDY_VERSION};
   put(await enrollStudy(p));setConsent(false)
  }catch(e){setError('تعذر فتح ملف القياس: '+String(e))}finally{working.current=false;setBusy(false)}
 }
 async function start(){const s=ref.current?replay(ref.current):null,n=s?nextWave(s):null;if(!s||!n)return;const at=Date.now();const dose=n.wave==='baseline'?null:academyDose(learning,s.assessments[0]!.completedAt!,at);if(await perform({type:'start',wave:n.wave,dose},at))setPaused(false)}
 async function answer(a:Answer|null){const s=ref.current?replay(ref.current):null,x=s?activeAssessment(s):null,q=s?currentItem(s):null;if(!s||!x||!q||s.withdrawn||working.current)return;const ms=elapsed();if(await perform({type:'answer',wave:x.wave,itemId:q.id,answer:a,ms}))cue('confirm')}
 async function pause(){if(!working.current&&await checkpoint())setPaused(true)}
 async function back(){if(working.current)return;if(it&&!paused&&!await checkpoint())return;onBack()}
 async function remove(){const r=ref.current;if(!r||working.current)return;working.current=true;setBusy(true);setError('');try{await deleteStudy(studyRef(r));put(null);setConfirmAction(null);setPaused(false);clock.current=null}catch(e){setError('تعذر حذف الملف: '+String(e))}finally{working.current=false;setBusy(false)}}
 const header=<header className="top"><Brand subtitle="مركز التطور"/><div className="header-actions"><button disabled={busy} onClick={()=>void back()}>العودة للأكاديمية</button>{it&&!paused&&<button disabled={busy} onClick={()=>void pause()}>إيقاف مؤقت</button>}</div></header>;
 const warning=error&&<div className="learn-error" role="alert">{error}<div className="learn-actions"><button disabled={busy} onClick={()=>void load()}>استعادة المحفوظ</button></div></div>;
 if(!loaded)return <div className="app academy evaluation" data-theme={theme}>{header}<main className="academy-main"><h1>مركز التطور</h1>{warning||<p role="status">استعادة بيانات القياس…</p>}</main></div>;
 if(it&&active&&state&&!state.withdrawn&&!paused)return <div className="app academy evaluation" data-theme={theme}>{header}<main className="academy-main"><div className="eval-test-head"><div><span className="academy-kicker">اختبار مستقل · {names[active.wave]}</span><h1>وضعية {active.answers.length+1} من {FORM_SIZE}</h1><p>إجابة واحدة دون تلميحات أو كشف الحل أثناء الاختبار.</p></div><span className="eval-form-chip">النموذج <b>{active.formId}</b></span></div>
 <div className="eval-steps" role="progressbar" aria-label="الأسئلة المسجلة" aria-valuenow={active.answers.length} aria-valuemin={0} aria-valuemax={FORM_SIZE}>{Array.from({length:FORM_SIZE},(_,i)=><i key={i} className={i<active.answers.length?'done':i===active.answers.length?'current':''}/>)}</div>{warning}
 <h2 className="eval-prompt" data-testid="eval-prompt">{it.proof.prompt}</h2>
 <div className="learning-layout eval-question"><div className="learn-board"><ExerciseBoard key={it.id} item={it} hideCheck enabled={it.proof.mode==='move'} blocked={busy} onAnswer={answer}/></div>
 <section className="learn-card exercise-card">{it.proof.mode==='choice'?<div className="learn-tasks">{it.proof.choices?.map(c=><button disabled={busy} key={c.value} onClick={()=>void answer({kind:'choice',value:c.value})}>{c.label}</button>)}</div>:<p className="learn-small">اختر قطعتك ثم مربع الوصول. لن تُعرض مربعات الحل.</p>}
 <div className="eval-quiet"><b>اختبار بلا مساعدة</b><p>كل إجابة تُسجل مرة واحدة. تجاوز السؤال إذا لم تعرف؛ يُحسب ضمن العدد الكلي دون نقاط.</p><button disabled={busy} onClick={()=>void answer(null)}>تجاوز السؤال</button></div><p role="status" className="learn-small">{busy?'جارٍ حفظ الإجابة أو الوقت…':'يمكنك الخروج والاستئناف من السؤال نفسه.'}</p></section></div></main></div>;
 const summaries=state?.assessments.flatMap(a=>{const s=waveSummary(a);return s?[s]:[]})??[],baseline=summaries.find(s=>s.wave==='baseline'),post=summaries.find(s=>s.wave==='post'),due=state?nextWave(state):null;
 const delta=baseline&&post?(post.correct-baseline.correct)/FORM_SIZE*100:null;
 return <div className="app academy evaluation" data-theme={theme}>{header}<main className="academy-main">
 <section className="eval-hero"><div><span className="academy-kicker">تحسن قابل للقياس</span><h1>مركز التطور</h1><p>تقدمك في التمارين والانتقال إلى وضعيات جديدة، كل مقياس بدليله الخاص.</p></div><div className="eval-hero-art" aria-hidden="true"><Piece color="w" kind="n"/><Piece color="b" kind="q"/></div></section>{warning}
 <div className="eval-kpis"><div><span>تدريب مستقل جديد</span><strong>{total.correct}/{total.independent}</strong><small>صحيح / محاولات مستقلة</small></div><div><span>وقت الأكاديمية المسجّل</span><strong>{mins(total.activeMs)}<small> د</small></strong><small>تدريب ومراجعة مكتملان</small></div><div><span>المختبر</span><strong>{counts.lab?counts.lab.success+'/'+counts.lab.done:'—'}</strong><small>أهداف محققة / محاولات</small></div><div><span>دفتر الأخطاء</span><strong>{counts.notebook?counts.notebook.due:'—'}</strong><small>بطاقات مستحقة للمراجعة</small></div></div>
 <div className="eval-grid"><section className="learn-card eval-panel"><h2>الانتقال إلى وضعيات جديدة</h2>
 {!state?<><p className="learn-small">خمسة نماذج مختلفة، كل نموذج {FORM_SIZE} وضعية. لن نقدم درجة Elo أو إثبات تحسن قبل توفر قياس مقارن.</p>
 <label className="eval-field">مستواك التقريبي<select value={band} disabled={pilot||busy} onChange={e=>setBand(e.target.value as Band)}>{BANDS.map(b=><option key={b} value={b}>{bands[b]}</option>)}</select></label>
 <label className="eval-check"><input type="checkbox" checked={pilot} disabled={busy} onChange={e=>setPilot(e.target.checked)}/> لدي رمز مشاركة من منسق تجربة</label>
 {pilot&&<label className="eval-field">رمز المشاركة<input aria-label="رمز المشاركة" value={code} maxLength={150} placeholder="P07:…" dir="ltr" onChange={e=>setCode(e.target.value)}/></label>}
 <label className="eval-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> أوافق على حفظ نتائج الاختبار والوقت محلياً؛ لا تُرسل تلقائياً. يمكنني التصدير أو الحذف.</label>
 <button className="primary eval-wide" disabled={!consent||busy||pilot&&!code.trim()} onClick={()=>void enroll()}>إنشاء ملف القياس</button></>:<>
 <div className="eval-profile"><span>{state.record.profile.mode==='pilot'?'مشاركة تجريبية · '+(state.record.profile.arm==='adaptive'?'تدريب تكيفي':'لعب وتحليل أساسي'):'قياس شخصي محلي'}</span><small>{bands[state.record.profile.band]}</small></div>
 <div className="eval-timeline">{WAVE_IDS.map((w,i)=>{const result=summaries.find(x=>x.wave===w),selected=due?.wave===w||active?.wave===w;return <div className={'eval-wave '+(result?'complete':selected?'next':'')} key={w}><i>{result?'✓':i+1}</i><div><b>{names[w]}</b><small>{result?fmt(result.completedAt!):active?.wave===w?'اختبار غير مكتمل':selected&&due?(due.dueAt<=now?'متاح الآن':fmt(due.dueAt)):'لم يحن بعد'}</small></div><strong>{result?result.correct+'/'+result.total:'—'}</strong></div>})}</div>
 {state.withdrawn?<p className="eval-notice">توقفت المشاركة. النتائج الموجودة محفوظة محلياً حتى تحذفها.</p>:active?<button className="primary eval-wide" disabled={busy} onClick={()=>setPaused(false)}>استئناف الاختبار</button>:due?<button className="primary eval-wide" disabled={busy||now<due.dueAt} onClick={()=>void start()}>{due.dueAt<=now?'ابدأ '+names[due.wave]:'الاختبار التالي غير متاح بعد'}</button>:<p className="eval-notice">اكتملت سلسلة القياس.</p>}
 <div className="eval-result" data-testid="eval-result"><span>التغير بعد التدريب</span><strong>{delta===null?'—':(delta>0?'+':'')+delta.toFixed(1)+' نقطة مئوية'}</strong><p>{delta===null?'يلزم اختبار baseline وpost كاملان.':'فرق وصفي بين نموذجين مختلفين، ليس تصنيفاً أو أثراً سببياً مثبتاً.'}</p>{post?.dose&&<p>وقت الأكاديمية المرصود بين القياسين: {mins(post.dose.activeMs)} دقيقة. لا يشمل وقت اللعب أو المختبر أو التدريب الخارجي.</p>}</div>
 </>}
 <p className="learn-small">النماذج متطابقة في توزيع الأهداف ومفصولة عن بنك التدريب بآلية تحقق هندسية؛ لم تُعاير صعوبتها بعد على عينة بشرية.</p></section>
 <section className="learn-card eval-panel"><h2>أدلة المهارات</h2><p className="learn-small">التدريب المستقل ونجاح الانتقال في الأكاديمية منفصلان عن الاختبار الزمني.</p><div className="eval-legend"><span>تدريب صحيح</span><span>انتقال صحيح</span></div>
 {evidence.map(s=><div className="eval-skill" key={s.id}><b>{skill(s.id).title_ar}</b><div className="eval-skill-line"><span>تدريب</span><div className="eval-meter"><i style={{width:(s.practice?s.correct/s.practice*100:0)+'%'}}/></div><small>{s.correct}/{s.practice}</small></div><div className="eval-skill-line"><span>انتقال</span><div className="eval-meter transfer"><i style={{width:(s.transfer?s.transferCorrect/s.transfer*100:0)+'%'}}/></div><small>{s.transferCorrect}/{s.transfer}</small></div></div>)}
 <p className="learn-small">الصفر في عدد المحاولات يعني نقص دليل، وليس مستوى مهارة صفري.</p></section></div>
 {state&&<section className="learn-card eval-privacy"><h2>البيانات والخصوصية</h2><p>ملف قياس مستقل عن الألعاب والأكاديمية. لا حسابات، ولا إرسال تلقائي. التصدير يحتوي معرفاً مستعاراً ودرجات وأوقاتاً مجمعة، لا FEN مباريات خاصة ولا إجابات الأسئلة.</p><div className="learn-actions"><button disabled={busy} onClick={()=>saveFile('atelier-p07-summary.json',exportSummary(state))}>تصدير ملخص القياس</button>{!state.withdrawn&&<button disabled={busy} onClick={()=>setConfirmAction('withdraw')}>إيقاف المشاركة</button>}<button disabled={busy} onClick={()=>setConfirmAction('delete')}>حذف ملف القياس</button></div>{confirmAction&&<div className="learn-error" role="alert"><b>{confirmAction==='delete'?'سيُحذف ملف P07 ونتائجه نهائياً من هذا الجهاز. لن تُحذف مبارياتك أو الأكاديمية.':'سيتم إيقاف الاختبارات التالية؛ يمكنك الاحتفاظ بالملخص أو حذفه.'}</b><div className="learn-actions"><button disabled={busy} onClick={()=>{if(confirmAction==='delete')void remove();else void perform({type:'withdraw'}).then(ok=>{if(ok)setConfirmAction(null)})}}>تأكيد {confirmAction==='delete'?'الحذف':'الإيقاف'}</button><button onClick={()=>setConfirmAction(null)}>إلغاء</button></div></div>}</section>}
 </main></div>
}
