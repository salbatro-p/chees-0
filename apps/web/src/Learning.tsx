import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ACTIVE_IDS,SKILLS,skill} from '../../../packages/chess-learn/src/graph.ts';
import type {ActiveSkill} from '../../../packages/chess-learn/src/graph.ts';
import {ITEMS,item} from '../../../packages/chess-learn/src/content.ts';
import type {Item} from '../../../packages/chess-learn/src/content-types.ts';
import {LESSONS} from '../../../packages/chess-learn/src/lessons.ts';
import {allStats,BUDGETS,createLearning,eligibleItems,stats} from '../../../packages/chess-learn/src/state.ts';
import type {Attempt,Draft,LearningState,Purpose,Budget,Config} from '../../../packages/chess-learn/src/state.ts';
import type {Answer} from '../../../packages/chess-learn/src/objectives.ts';
import {buildPlan,nextItem} from '../../../packages/chess-learn/src/planner.ts';
import {encodeLearning} from '../../../packages/chess-learn/src/record.ts';
import {readPosition,squareAt} from '../../../packages/chess-domain/src/rules.ts';
import type {Square,Promotion} from '../../../packages/chess-domain/src/rules.ts';
import {IndexedLearningStore} from './learning-idb.ts';
import {LearningController} from './learning-controller.ts';
import './learning.css';
const Lab=React.lazy(()=>import('./Lab.tsx').then(m=>({default:m.Lab})));
const store=new IndexedLearningStore();
import {Brand,Piece,useAppearance} from './appearance.tsx';
const names={k:'ملك',q:'وزير',r:'رخ',b:'فيل',n:'حصان',p:'بيدق'};
const colorNames={w:'الأبيض',b:'الأسود'};
const purposes:Record<Purpose,string>={diagnostic:'تشخيص',practice:'تدريب',transfer:'اختبار انتقال',review:'مراجعة مستحقة'};
const blockLabels={review:'مراجعة',lesson:'درس موجز',practice:'تدريب مركز',mixed:'مسائل متنوعة',play:'تطبيق في اللعب'};
const blockColors={review:'#75c6b0',lesson:'#dcac75',practice:'#8db8df',mixed:'#ad9edb',play:'#9bb999'};
type Timer={id:string;start:number|null;accumulated:number};
function stamp(t:number){return new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(t))}
function saveFile(name:string,raw:string){const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function Learning({theme,onBack}:{theme:string;onBack:()=>void}){
 const {cue}=useAppearance();
 const [labOpen,setLabOpen]=useState(false);
 const [controller,setController]=useState<LearningController|null>(null),[state,setState]=useState<LearningState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[selectedSkill,setSelectedSkill]=useState<ActiveSkill>('F01');
 const [feedbackId,setFeedbackId]=useState<string|null>(null),[now,setNow]=useState(Date.now());
 const timer=useRef<Timer|null>(null),working=useRef(false);
 async function initialize(){
  if(working.current)return;working.current=true;setBusy(true);setError('');
  try{
   let s=await store.load();if(!s){s=createLearning(crypto.randomUUID(),Date.now());try{await store.commit(null,s)}catch{const concurrent=await store.load();if(!concurrent)throw Error('learning_creation_failed');s=concurrent}}
   setController(new LearningController(s,store,Date.now,()=>crypto.randomUUID()));setState(s);setFeedbackId(null);if(s.active)setSelectedSkill(item(s.active.itemId).skill);
  }catch(e){setError('تعذر استرجاع ملف التعلم. لم نحذف البيانات: '+String(e))}
  finally{working.current=false;setBusy(false)}
 }
 useEffect(()=>{void initialize()},[]);
 useEffect(()=>{const interval=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(interval)},[]);
 useEffect(()=>{
  const a=state?.active;if(!a){timer.current=null;return}
  timer.current={id:a.id,start:document.visibilityState==='visible'?performance.now():null,accumulated:0};
  const visibility=()=>{const t=timer.current;if(!t||t.id!==a.id)return;const n=performance.now();if(t.start!==null){t.accumulated+=Math.max(0,n-t.start);t.start=null}if(document.visibilityState==='visible')t.start=n};
  document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility)
 },[state?.active?.id]);
 function elapsed(){const t=timer.current;if(!t)return 0;return Math.min(3600000,Math.floor(t.accumulated+(t.start===null?0:Math.max(0,performance.now()-t.start))))}
 function resetTimer(){const t=timer.current;if(t){t.accumulated=0;t.start=document.visibilityState==='visible'?performance.now():null}}
 async function act(draft:Draft):Promise<boolean>{
  if(!controller||working.current)return false;working.current=true;setBusy(true);setError('');
  try{
   const r=await controller.act(draft);if(!r.ok){setError('لم تُسجّل العملية: '+r.reason);return false}
   if(draft.type==='hint'||draft.type==='checkpoint'||draft.type==='submit'||draft.type==='skip')resetTimer();
   setState(r.state);setNow(Date.now());return true;
  }catch(e){setError('تعذر الحفظ. بقيت المحاولة السابقة دون تغيير. أعد تحميل التقدم عند التعارض: '+String(e));return false}
  finally{working.current=false;setBusy(false)}
 }
 async function begin(purpose:Purpose,id?:ActiveSkill){
  if(!controller||working.current)return;
  const next=nextItem(controller.state,purpose,Date.now(),id);if(!next){setError('لا توجد وضعيات جديدة أو مراجعات مستحقة لهذا المسار في البنك الحالي.');setFeedbackId(null);return}
  if(await act({type:'start',itemId:next.id,purpose,attemptId:crypto.randomUUID()})){setSelectedSkill(next.skill);setFeedbackId(null)}
 }
 async function answer(a:Answer){
  const current=controller?.state.active;if(!current)return;
  if(await act({type:'submit',attemptId:current.id,answer:a,elapsedMs:elapsed()})){setFeedbackId(current.id);const t=controller?.state.attempts.at(-1);cue(current.purpose==='diagnostic'||current.purpose==='transfer'?'confirm':t?.outcome==='correct'?'correct':'incorrect')}
 }
 async function skip(){const a=controller?.state.active;if(!a)return;if(await act({type:'skip',attemptId:a.id,elapsedMs:elapsed()}))setFeedbackId(a.id)}
 async function hint(){const a=controller?.state.active;if(a&&await act({type:'hint',attemptId:a.id,elapsedMs:elapsed()}))cue('hint')}
 async function back(){
  if(working.current)return;const a=controller?.state.active;
  if(a&&!await act({type:'checkpoint',attemptId:a.id,elapsedMs:elapsed()}))return;
  onBack()
 }
 if(labOpen)return <React.Suspense fallback={<main className="loading">جارٍ فتح المختبر…</main>}><Lab theme={theme} onBack={()=>setLabOpen(false)}/></React.Suspense>;
 const header=<header className="top"><Brand subtitle="الأكاديمية"/><div className="header-actions"><button disabled={busy} onClick={()=>void back()}>العودة للعب</button></div></header>;
 if(!state)return <div className="app academy" data-theme={theme}>{header}<main><h1>الأكاديمية</h1><p role="status">{error||'استعادة ملف التعلم…'}</p>{error&&<button onClick={()=>void initialize()}>إعادة المحاولة</button>}</main></div>;
 const a=state.active,feedback=feedbackId?state.attempts.find(v=>v.id===feedbackId):undefined,current=a?item(a.itemId):feedback?item(feedback.itemId):null;
 const plan=buildPlan(state,now),all=allStats(state,now),selected=stats(state,selectedSkill,now);
 const dueList=Object.values(state.reviews).sort((x,y)=>x.dueAt-y.dueAt),nextDue=dueList[0];
 const errorBox=error&&<div className="learn-error" role="alert">{error}<div className="learn-actions"><button disabled={busy} onClick={()=>void initialize()}>استعادة المحفوظ</button></div></div>;
 const disclaimer=<div className="academy-note"><b>نسخة تدريب داخلية —</b> المحتوى متحقق آلياً، ولم يعتمد بعد من مدرب مستقل. أرقام التقدم دليل على هذه التمارين فقط وليست تصنيفاً أو ضماناً للتحسن.</div>;
 if(current&&(a||feedback)){
  const purpose=(a??feedback)!.purpose,assessment=purpose==='diagnostic'||purpose==='transfer',hints=a?.hints??feedback?.hints??0;
  const next=nextItem(state,purpose,now,purpose==='diagnostic'||purpose==='review'?undefined:current.skill);
  const i=current;
  return <div className="app academy" data-theme={theme}>{header}<main className="academy-main">
   <div className="academy-head"><div><span className="academy-kicker">{purposes[purpose]} · {skill(i.skill).title_ar}</span><h1>{assessment?'محاولة مستقلة':'تدريب على الرقعة'}</h1><p>{assessment?'لا تلميحات ولا إجابة معروضة في هذا المسار.':'اختر نقلة أو إجابة بنفسك، ثم افحص الدليل.'}</p></div></div>
   {errorBox}
   <div className="learning-layout">
    <div className="learn-board"><ExerciseBoard key={i.id+((a??feedback)?.id??'')} item={i} enabled={!!a&&i.proof.mode==='move'} blocked={busy} feedback={assessment?undefined:feedback} onAnswer={answer}/></div>
    <section className="learn-card exercise-card">
     <h2 data-testid="learning-prompt">{i.proof.prompt}</h2>
     {a&&i.proof.mode==='choice'&&<div className="learn-tasks">{i.proof.choices?.map(c=><button key={c.value} disabled={busy} onClick={()=>void answer({kind:'choice',value:c.value})}>{c.label}</button>)}</div>}
     {a&&i.proof.mode==='move'&&<p className="learn-small">اختر قطعة ثم مربع الوصول. لا تظهر المربعات القانونية تلقائياً.</p>}
     {a&&!assessment&&hints>0&&<div className="feedback-box"><b>تلميح {hints}/2</b><p>{i.proof.hint}</p>{hints===2&&<p>{i.proof.hint2}</p>}<p className="learn-small">لن تُحسب هذه المحاولة كدليل مستقل جديد.</p></div>}
     {a&&<div className="learn-actions">{!assessment&&<button disabled={busy||hints>=2} onClick={()=>void hint()}>{hints?'تلميح إضافي':'تلميح'}</button>}<button disabled={busy} onClick={()=>void skip()}>تجاوز الوضعية</button></div>}
     {feedback&&!assessment&&<div className={'feedback-box '+(feedback.outcome==='correct'?'success':'failure')} data-testid="attempt-feedback" role="status">
      <b>{feedback.outcome==='correct'?'إجابة صحيحة':feedback.outcome==='incorrect'?'إجابة غير صحيحة':'تم التجاوز'}</b>
      <p>{i.proof.rationale}</p><p className="learn-small">{feedback.independent?'سُجلت المحاولة كدليل مستقل أول مرة.':'لا تُضاف إلى إتقان الوضعيات الجديدة.'}</p>
      <div className="answer-list">{i.proof.answers.slice(0,8).map(v=><code key={v}>{i.proof.mode==='choice'?i.proof.choices?.find(c=>c.value===v)?.label??v:v}</code>)}</div>{i.proof.answers.length>8&&<p className="learn-small">و{ i.proof.answers.length-8 } حلول قانونية أخرى.</p>}
     </div>}
     {feedback&&assessment&&<div className="feedback-box" data-testid="attempt-feedback" role="status"><b>تم تسجيل المحاولة المستقلة</b><p>لا نعرض حل هذه الوضعية. تظهر النتيجة المجمعة بعد اكتمال المجموعة.</p></div>}
     {feedback&&<div className="learn-actions">{next&&<button className="primary" disabled={busy} onClick={()=>void begin(purpose,purpose==='diagnostic'||purpose==='review'?undefined:i.skill)}>الوضعية التالية</button>}<button onClick={()=>setFeedbackId(null)}>العودة للخطة</button></div>}
     <p className="learn-small" role="status">{busy?'جارٍ الحفظ…':'تُحفظ المحاولة محلياً.'}</p>
    </section>
   </div>
  </main></div>
 }
 const practiceLeft=eligibleItems(state,'practice',now,selectedSkill).length,transferLeft=eligibleItems(state,'transfer',now,selectedSkill).length,diagLeft=eligibleItems(state,'diagnostic',now).length;
 return <div className="app academy" data-theme={theme}>{header}<main className="academy-main">
  <div className="academy-head"><div><span className="academy-kicker">استرجاع نشط · تدريب هادف</span><h1>أكاديمية الشطرنج</h1><p>تدرّب على المهارة التي تحتاجها، ثم أثبتها بمحاولة جديدة دون تلميح.</p></div><button disabled={busy||!diagLeft} className="primary" onClick={()=>void begin('diagnostic')}>ابدأ التشخيص</button></div>
  {disclaimer}{errorBox}
  <section className="learn-card lab-entry" style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:16}}><div><h2>مختبر الشطرنج</h2><p className="learn-small">النهايات، أفكار الافتتاحيات، ومواقف لعب ضد دفاع فعلي.</p></div><button className="primary" disabled={busy} onClick={()=>setLabOpen(true)}>افتح المختبر</button></section>
  <div className="learn-stats">
    <div className="learn-stat"><strong data-testid="academy-independent">{all.reduce((n,t)=>n+t.independent,0)}</strong><span>محاولات مستقلة جديدة</span></div>
    <div className="learn-stat"><strong data-testid="academy-due">{plan.due}</strong><span>مراجعات مستحقة</span></div>
    <div className="learn-stat"><strong>{state.milestones.length}/{ACTIVE_IDS.length}</strong><span>دليل إتقان أولي</span></div>
  </div>
  <div className="learning-grid">
   <section className="learn-card">
    <h2>خطتك التكيفية</h2><p className="learn-small">المحور الأول: <b>{skill(plan.primary).title_ar}</b> · {plan.reason}</p>
    <div className="plan-fields">
     <label>ميزانية الجلسة<select aria-label="ميزانية الجلسة" disabled={busy} value={state.config.budget} onChange={e=>void act({type:'configure',config:{...state.config,budget:Number(e.target.value) as Budget}})}>{BUDGETS.map(b=><option key={b} value={b}>{b} دقيقة</option>)}</select></label>
     <label>هدف التدريب<select aria-label="هدف التدريب" disabled={busy} value={state.config.goal} onChange={e=>void act({type:'configure',config:{...state.config,goal:e.target.value as Config['goal']}})}><option value="foundation">الأساسيات</option>{ACTIVE_IDS.map(id=><option key={id} value={id}>{skill(id).title_ar}</option>)}</select></label>
    </div>
    <div className="plan-track" aria-hidden="true">{plan.blocks.map((b,i)=><span key={i} style={{background:blockColors[b.type],width:(b.minutes/plan.budget*100)+'%'}}/>)}</div>
    <div data-testid="plan-blocks">{plan.blocks.map((b,i)=><div className="plan-line" key={i}><i style={{background:blockColors[b.type]}}/><div><b>{blockLabels[b.type]}{b.type==='play'?'':' · '+skill(b.skill).title_ar}</b><small>{b.reason}</small></div><strong>{b.minutes} د</strong></div>)}</div>
    <div className="learn-actions">{plan.due>0&&<button className="primary" disabled={busy} onClick={()=>void begin('review')}>ابدأ المراجعة</button>}<button disabled={busy||(!eligibleItems(state,'practice',now,plan.primary).length&&!eligibleItems(state,'transfer',now,plan.primary).length)} onClick={()=>void begin(eligibleItems(state,'practice',now,plan.primary).length?'practice':'transfer',plan.primary)}>{eligibleItems(state,'practice',now,plan.primary).length?'تدريب المحور الأول':'اختبار المحور الأول'}</button></div>
    <div className="divider"/><h2>المراجعة المتباعدة</h2><p className="learn-small">المواعيد تُحفظ بتوقيت UTC وتعرض محلياً ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
    {nextDue?<p data-testid="next-review" title={new Date(nextDue.dueAt).toISOString()}>{plan.due?plan.due+' مراجعة مستحقة الآن': 'المراجعة التالية: '+stamp(nextDue.dueAt)}</p>:<p className="learn-small">ستظهر المراجعات بعد أول تدريب.</p>}
   </section>
   <section className="learn-card"><h2>خريطة المهارات</h2><p className="learn-small">{ACTIVE_IDS.length} وحدات تجريبية من {SKILLS.length} مهارة مخططة. اختر هدفاً يدوياً.</p>
    <div className="skill-list">{all.map(t=><button className="skill-card" key={t.id} aria-pressed={selectedSkill===t.id} aria-label={skill(t.id).title_ar} onClick={()=>setSelectedSkill(t.id)}><div><b>{skill(t.id).title_ar}</b><span>{t.correct}/{t.independent} إجابات مستقلة صحيحة</span></div><em>{t.qualified?'دليل أولي':t.due?'مستحقة':t.independent?'قيد التعلم':'لم تبدأ'}</em><div className="skill-bar"><i style={{width:Math.min(100,t.independent/skill(t.id).assessment.min_unassisted_new*100)+'%'}}/></div></button>)}</div>
    <div className="lesson-text"><h3>{skill(selectedSkill).title_ar}</h3><p style={{color:'var(--text)',fontSize:14}}>{LESSONS[selectedSkill].takeaway}</p><ul>{LESSONS[selectedSkill].steps.map(t=><li key={t}>{t}</li>)}</ul><p>{LESSONS[selectedSkill].limit}</p>
    <p data-testid="skill-evidence">تشخيص: {selected.diagnostic}/2{selected.diagnostic===2?' · '+selected.diagnosticCorrect+' صحيحة':''} · انتقال: {selected.transfer}/5{selected.transfer===5?' · '+selected.transferCorrect+' صحيحة':''}</p>
    <p>{selected.qualified?'دليل تمارين أولي؛ بانتظار تحقق التطبيق في مباريات حقيقية.':selected.transferReady?'اختبار انتقال متاح؛ إتقان كامل غير معتمد.':'اختبار الانتقال يحتاج 10 محاولات جديدة و80% في آخر عشر، أو نجاح التشخيص لفتح الاختبار مبكراً.'}</p>
    <div className="learn-actions"><button className="primary" disabled={busy||!practiceLeft} onClick={()=>void begin('practice',selectedSkill)}>تدريب المهارة ({practiceLeft})</button><button disabled={busy||!transferLeft} onClick={()=>void begin('transfer',selectedSkill)}>اختبار انتقال ({transferLeft})</button></div></div>
   </section>
  </div>
  <section className="learn-card" style={{marginTop:16}}><h2>سجل التعلم</h2>{state.attempts.length?<div className="learn-history">{state.attempts.slice(-6).reverse().map(t=><div key={t.id} className="history-row"><div>{skill(item(t.itemId).skill).title_ar}<span> · {purposes[t.purpose]} · {Math.round(t.activeMs/1000)} ث</span></div><b>{t.purpose==='diagnostic'||t.purpose==='transfer'?'مسجلة':t.outcome==='correct'?(t.hints?'بمساعدة':'صحيحة'):t.outcome==='skipped'?'متجاوزة':'تحتاج مراجعة'}</b></div>)}</div>:<p className="learn-small">لا توجد محاولات بعد. ابدأ التشخيص أو اختر مهارة.</p>}
  <div className="learn-actions"><button onClick={()=>saveFile('atelier-learning-v1.json',JSON.stringify(encodeLearning(state),null,2))}>تصدير سجل التعلم</button><span className="learn-small" role="status">{busy?'جارٍ الحفظ…':'محفوظ محلياً'}</span></div></section>
  <footer className="learn-footer">CHECKMATE ATELIER · P03 · لا حسابات أو إرسال نتائج التعلم خارج الجهاز.</footer>
 </main></div>
}
function ExerciseBoard({item:i,enabled,blocked,feedback,onAnswer}:{item:Item;enabled:boolean;blocked:boolean;feedback?:Attempt|undefined;onAnswer:(a:Answer)=>Promise<void>}){
 const p=useMemo(()=>readPosition(i.fen),[i.fen]),flip=p.turn==='b';
 const [selected,setSelected]=useState<Square|null>(null),[focus,setFocus]=useState<Square>(flip?'e7':'e2'),[promotion,setPromotion]=useState<{from:Square;to:Square}|null>(null);
 const boardRef=useRef<HTMLDivElement|null>(null),promotionRef=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{if(promotion)promotionRef.current?.querySelector('button')?.focus()},[promotion]);
 const proofMove=feedback&&i.proof.mode==='move'?(feedback.outcome==='correct'&&feedback.answer?.kind==='move'?feedback.answer.uci:i.proof.answers[0]):null;
 function pick(s:Square){
  if(!enabled||blocked||promotion)return;setFocus(s);const piece=p.pieces.find(x=>x.square===s);
  if(!selected||piece?.color===p.turn){setSelected(piece?.color===p.turn?(s===selected?null:s):null);return}
  const own=p.pieces.find(x=>x.square===selected);
  if(own?.type==='p'&&s[1]===(p.turn==='w'?'8':'1')){setPromotion({from:selected,to:s});return}
  void onAnswer({kind:'move',uci:selected+s});
 }
 const label=(s:Square)=>{const v=p.pieces.find(x=>x.square===s);return s+' '+(v?names[v.type]+' '+colorNames[v.color]:'فارغ')};
 return <><div className="learn-rail"><span>الدور: <b>{colorNames[p.turn]}</b></span><span>{p.check?'الملك تحت الكش':''}</span></div>
 <div className="board-frame"><div className="board" ref={boardRef} dir="ltr" aria-label="رقعة التدريب">
 {Array.from({length:64},(_,k)=>{
  const row=Math.floor(k/8),col=k%8,s=squareAt(row,col,flip),piece=p.pieces.find(x=>x.square===s);
  const cls='square '+((row+col)%2?'dark':'light')+(selected===s&&enabled?' selected':'')+(proofMove&&(s===proofMove.slice(0,2)||s===proofMove.slice(2,4))?' solution-square':'');
  const children=<>{col===0&&<span className="rank" aria-hidden="true">{s[1]}</span>}{row===7&&<span className="file" aria-hidden="true">{s[0]}</span>}{piece&&<Piece color={piece.color} kind={piece.type}/>} {piece?.type==='k'&&piece.color===p.turn&&p.check&&<span className="check-emblem" aria-hidden="true">!</span>}</>;
  if(!enabled)return <div key={s} className={cls+' readonly'} data-learning-square={s} role="img" aria-label={label(s)}>{children}</div>;
  return <button key={s} type="button" data-learning-square={s} tabIndex={focus===s?0:-1} aria-pressed={selected===s} aria-disabled={blocked} aria-label={label(s)} className={cls} onClick={()=>pick(s)} onKeyDown={e=>{
   if(e.key==='Escape'){setSelected(null);setPromotion(null);e.preventDefault();return}
   const d:Record<string,[number,number]>={ArrowRight:[0,1],ArrowLeft:[0,-1],ArrowUp:[-1,0],ArrowDown:[1,0]},delta=d[e.key];if(!delta)return;
   e.preventDefault();const r=row+delta[0],c=col+delta[1];if(r<0||r>7||c<0||c>7)return;
   const f=squareAt(r,c,flip);setFocus(f);boardRef.current?.querySelector<HTMLButtonElement>('[data-learning-square="'+f+'"]')?.focus();
  }}>{children}</button>
 })}
 </div>{promotion&&enabled&&<div ref={promotionRef} className="promotion" role="group" aria-label="ترقية البيدق" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setPromotion(null);boardRef.current?.querySelector<HTMLButtonElement>('[data-learning-square="'+focus+'"]')?.focus()}else if(e.key==='Tab'){const buttons=[...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];if(buttons.length&&(e.shiftKey&&document.activeElement===buttons[0]||!e.shiftKey&&document.activeElement===buttons.at(-1))){e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0])?.focus()}}}}><b>اختر الترقية</b><div className="promotion-select">{(['q','r','b','n'] as Promotion[]).map(x=><button key={x} disabled={blocked} aria-label={names[x]} onClick={()=>{void onAnswer({kind:'move',uci:promotion.from+promotion.to+x});setPromotion(null)}}><Piece color={p.turn} kind={x} extra="promo-icon"/><span>{names[x]}</span></button>)}</div><button onClick={()=>setPromotion(null)}>إلغاء</button></div>}</div>
 <p className="learn-board-caption">حقوق التبييت: <b dir="ltr">{p.fen.split(' ')[2]}</b> · مربع الأخذ بالتجاوز: <b dir="ltr">{p.fen.split(' ')[3]}</b> (— لا حق متاح)</p></>
}
