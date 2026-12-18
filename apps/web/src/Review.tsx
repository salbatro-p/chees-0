import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {Game} from '../../../packages/chess-domain/src/game.ts';
import {readPosition} from '../../../packages/chess-domain/src/rules.ts';
import {reviewSource,analyzePly,assessAlternative,branch,exactProof,stableConcern,PREVIEW_NODES,REFINE_NODES,MAX_BATCH} from '../../../packages/chess-review/src/review.ts';
import type {Analysis,Grade,ReviewPly} from '../../../packages/chess-review/src/review.ts';
import type {PV,Score} from '../../../packages/chess-ai/src/types.ts';
import {emptyBook,makeCard,transfer} from '../../../packages/chess-review/src/notebook.ts';
import type {Book,Action,Entry} from '../../../packages/chess-review/src/notebook.ts';
import {skill} from '../../../packages/chess-learn/src/graph.ts';
import {makeSession,enginePath} from './engine.ts';
import {readBook,commitBook} from './review-idb.ts';
import {ReviewBoard} from './ReviewBoard.tsx';
import './review.css';
type Theme='studio'|'light'|'contrast';
const colors={w:'الأبيض',b:'الأسود'};
const goalText={mate_one:'حقق كش مات بنقلة واحدة.',avoid_mate_one:'اختر نقلة تمنع كل رد يحقق مات فوراً للخصم.'};
const gradeText:Record<Grade,string>={close:'خيارات متقاربة أو نفس إشارة المات',loss:'فارق تقييمي يستحق الفحص',mate_change:'تغير في دليل المات',uncertain:'الدليل غير حاسم'};
const scoreText=(s:Score)=>(s.bound==='lower'?'≥ ':s.bound==='upper'?'≤ ':'')+(s.kind==='mate'?(s.value>0?'مات لصالح اللاعب ':'مات ضده ')+Math.abs(s.value):(s.value>0?'+':'')+(s.value/100).toFixed(2));
const labelPly=(p:ReviewPly)=>p.fullmove+(p.side==='w'?'.':'...')+' '+p.san;
function moveSan(fen:string,u:string){return readPosition(fen).legal.find(m=>m.uci===u)?.san??u}
function formatDate(at:number){return new Date(at).toLocaleString('ar',{dateStyle:'medium',timeStyle:'short'})}
function exportBook(b:Book){const url=URL.createObjectURL(new Blob([JSON.stringify(b,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='atelier-error-notebook-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function Review({game,theme,initialNotebook,onBack}:{game:Game;theme:Theme;initialNotebook:boolean;onBack:()=>void}){
 const source=useMemo(()=>game.status==='ended'&&game.moves.length?reviewSource(game):null,[game]);
 const [tab,setTab]=useState<'studio'|'book'>(initialNotebook?'book':'studio'),[book,setBook]=useState<Book>(emptyBook),[bookReady,setBookReady]=useState(false),[bookBusy,setBookBusy]=useState(false),[bookError,setBookError]=useState('');
 const [index,setIndex]=useState(0),[flip,setFlip]=useState(false),[self,setSelf]=useState<string|null>(null),[unlocked,setUnlocked]=useState(false),[filter,setFilter]=useState<'all'|'w'|'b'>('all');
 const [preview,setPreview]=useState<Record<number,Analysis>>({}),[refined,setRefined]=useState<Record<number,Analysis>>({}),[progress,setProgress]=useState(''),[job,setJob]=useState<'preview'|'refine'|'alternative'|null>(null),[err,setErr]=useState('');
 const [line,setLine]=useState<readonly string[]>([]),[step,setStep]=useState(0),[lineLabel,setLineLabel]=useState(''),[alternative,setAlternative]=useState<string|null>(null),[altResult,setAltResult]=useState<{line:PV|null;grade:Grade;gap:number|null}|null>(null);
 const generation=useRef(0),running=useRef<{abort:AbortController;session:ReturnType<typeof makeSession>}|null>(null),mounted=useRef(true),writing=useRef(false);
 const [selectedCard,setSelectedCard]=useState<string|null>(null),[task,setTask]=useState<'recall'|'transfer'|null>(null),[answerMessage,setAnswerMessage]=useState('');
 const p=source?.plies[index],a=p?(refined[index]??preview[index]):undefined,proof=useMemo(()=>p&&unlocked?exactProof(p):null,[p,unlocked]),seen=!!(p&&source&&book.entries.some(e=>e.card.id===source.id+':'+source.fingerprint+':'+p.ply));
 const b=tab==='studio'&&p?branch(p.before.fen,line,step):null;
 const entry=book.entries.find(e=>e.card.id===selectedCard);
 const t=entry&&task==='transfer'&&entry.card.transferId?transfer(entry.card.transferId):null;
 const taskFen=entry&&task?(t?.fen??entry.card.ply.before.fen):null;
 function cancel(){generation.current++;running.current?.abort.abort();running.current?.session.close();running.current=null;setJob(null);setProgress('')}
 function navigate(i:number){if(job||!source||!source.plies[i])return;setIndex(i);setLine([]);setStep(0);setLineLabel('');setAlternative(null);setAltResult(null);if(!unlocked)setSelf(null)}
 async function load(){setBookError('');try{const v=await readBook();if(mounted.current){setBook(v);setBookReady(true)}}catch(e){if(mounted.current)setBookError('تعذر فتح الدفتر: '+String(e))}}
 useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;generation.current++;running.current?.abort.abort();running.current?.session.close()}},[]);
 async function persist(action:Action){if(writing.current||!bookReady)return false;writing.current=true;setBookBusy(true);setBookError('');try{const next=await commitBook(book.revision,action);if(mounted.current)setBook(next);return true}catch(e){if(mounted.current)setBookError('تعذر الحفظ. أعد تحميل الدفتر قبل المحاولة: '+String(e));return false}finally{writing.current=false;if(mounted.current)setBookBusy(false)}}
 async function run(kind:'preview'|'refine'|'alternative',work:(session:ReturnType<typeof makeSession>,signal:AbortSignal,valid:()=>boolean)=>Promise<void>){
  if(!unlocked||running.current||!source)return;const id=++generation.current,abort=new AbortController(),session=makeSession();running.current={abort,session};setJob(kind);setErr('');setProgress('جارٍ تجهيز المحرك المحلي…');
  const valid=()=>mounted.current&&generation.current===id&&!abort.signal.aborted;
  try{const r=await fetch(enginePath,{method:'HEAD',cache:'no-store',signal:abort.signal});if(!r.ok||!/javascript/i.test(r.headers.get('content-type')??''))throw Error('المحرك المحلي غير مجهز؛ راجع README.');if(valid())await work(session,abort.signal,valid)}
  catch(e){if(valid())setErr(String(e instanceof Error?e.message:e))}
  finally{session.close();if(valid()){running.current=null;setJob(null);setProgress('')}}
 }
 async function scan(){if(!source)return;const todo=source.plies.filter(x=>!preview[x.ply]).slice(0,MAX_BATCH);if(!todo.length)return;
  await run('preview',async(s,signal,valid)=>{for(const [j,ply] of todo.entries()){if(!valid())return;setProgress('فحص '+(j+1)+' / '+todo.length);const r=await analyzePly(s,ply,PREVIEW_NODES,1,signal);if(valid())setPreview(old=>({...old,[ply.ply]:r}))}})
 }
 async function refineCritical(){if(!source)return;const todo=Object.values(preview).filter(a=>!refined[a.ply]&&(a.proof||a.grade==='loss'||a.grade==='mate_change')).sort((a,b)=>Number(!!b.proof)-Number(!!a.proof)||Number(b.grade==='mate_change')-Number(a.grade==='mate_change')||(b.gap??0)-(a.gap??0)).slice(0,12);
  if(!todo.length)return;await run('refine',async(s,signal,valid)=>{for(const [j,row] of todo.entries()){if(!valid())return;setProgress('تحسين اللحظات الحرجة '+(j+1)+' / '+todo.length);const r=await analyzePly(s,source.plies[row.ply]!,REFINE_NODES,3,signal);if(valid())setRefined(old=>({...old,[row.ply]:r}))}})
 }
 async function refine(){if(!p)return;await run('refine',async(s,signal,valid)=>{setProgress('مقارنة ثلاثة مسارات والنقلة الفعلية…');const r=await analyzePly(s,p,REFINE_NODES,3,signal);if(valid())setRefined(old=>({...old,[p.ply]:r}))})}
 async function alt(){if(!p||!refined[p.ply]||!alternative)return;const u=alternative;await run('alternative',async(s,signal,valid)=>{setProgress('إعادة بحث البديل…');const r=await assessAlternative(s,p,refined[p.ply]!,u,signal);if(valid())setAltResult(r)})}
 function showLine(moves:readonly string[],label:string){if(!p)return;branch(p.before.fen,moves,moves.length);setLine(moves);setStep(0);setLineLabel(label)}
 async function save(){if(!p||!source||seen||!unlocked)return;try{const card=makeCard(source,p,preview[index],refined[index],book,Date.now());await persist({type:'add',card})}catch(e){setBookError(String(e))}}
 async function openTransfer(e:Entry){if(await persist({type:'open_transfer',cardId:e.card.id,at:Math.max(Date.now(),e.attempts.at(-1)?.at??0,e.transferOpenedAt??0)})){setTask('transfer');setAnswerMessage('')}}
 async function answer(u:string){if(!entry||!task)return;const correct=task==='transfer'?t!.answers.includes(u):entry.card.basis.kind==='exact'&&entry.card.basis.proof.answers.includes(u);
  if(await persist({type:'attempt',cardId:entry.card.id,kind:task,uci:u,id:crypto.randomUUID(),at:Math.max(Date.now(),entry.attempts.at(-1)?.at??0,entry.transferOpenedAt??0)})){setAnswerMessage(correct?(task==='recall'?'إجابة صحيحة. تم تسجيل الاسترجاع.':'تم تحقيق هدف الوضعية الجديدة.'):'لم تحقق الهدف المحدد. تم تسجيل المحاولة دون رفع إتقان الأكاديمية.');setTask(null)}
 }
 function switchTab(v:'studio'|'book'){cancel();setTab(v);setTask(null);setAnswerMessage('')}
 return <div className="app review-app" data-theme={theme} dir="rtl"><header className="top"><div className="brand"><span className="monogram">♞</span><div><strong>CHECKMATE ATELIER</strong><small>استوديو المراجعة</small></div></div><div className="header-actions"><button disabled={bookBusy} onClick={()=>{cancel();onBack()}}>العودة للعب</button></div></header>
 <main className="review-main"><div className="review-title"><div><h1>{tab==='studio'?'مراجعة المباراة':'دفتر الأخطاء'}</h1><p>{tab==='studio'?'تأمل قرارك قبل أن ترى تقييم المحرك.':'استرجع لحظاتك الصعبة ثم اختبر الفكرة في وضعية أخرى.'}</p></div><div className="review-tabs"><button aria-pressed={tab==='studio'} disabled={!source||bookBusy} onClick={()=>switchTab('studio')}>المباراة</button><button aria-pressed={tab==='book'} disabled={bookBusy} onClick={()=>switchTab('book')}>دفتر الأخطاء ({book.entries.length})</button></div></div>
 {bookError&&<div className="review-notice" role="alert">{bookError}<button onClick={()=>void load()}>استعادة الدفتر</button></div>}
 {tab==='studio'&&source&&p&&b&&<>
 <div className="review-summary"><div><span>النتيجة</span><b dir="ltr">{source.result}</b></div><div><span>الوضعيات المفحوصة</span><b>{Object.keys(preview).length}/{source.plies.length}</b></div><div><span>لحظات للفحص</span><b>{Object.values(preview).filter(v=>v.proof||v.grade==='loss'||v.grade==='mate_change').length}</b></div></div>
 <div className="review-grid"><section className="review-board-section">
 <ReviewBoard key={'play-'+index} fen={b.position.fen} flipped={flip} enabled={!job&&step===0&&line.length===0} arrow={unlocked&&step<line.length?(line[step]??null):null} onMove={u=>{if(!unlocked)setSelf(u);else{setAlternative(u);setAltResult(null)}}}/>
 <div className="review-controls"><button onClick={()=>setFlip(x=>!x)}>اقلب الرقعة</button><button disabled={!!job||index===0} onClick={()=>navigate(index-1)}>النقلة السابقة</button><button disabled={!!job||index===source.plies.length-1} onClick={()=>navigate(index+1)}>النقلة التالية</button></div>
 {line.length>0&&<div className="review-panel branch-panel"><b>{lineLabel}</b><div dir="ltr" className="branch-san">{branch(p.before.fen,line,line.length).san.map((san,j)=><button key={j} aria-pressed={step===j+1} onClick={()=>setStep(j+1)}>{san}</button>)}</div><div className="review-controls"><button disabled={step===0} onClick={()=>setStep(n=>n-1)}>رجوع</button><button disabled={step===line.length} onClick={()=>setStep(n=>n+1)}>تقدم</button><button onClick={()=>{setLine([]);setStep(0)}}>وضعية المباراة</button></div></div>}
 </section><section className="review-panel review-decision">
 <span className="review-kicker">{colors[p.side]} · {labelPly(p)}</span>
 {!unlocked?<><h2>ما القرار الذي كنت ستتخذه؟</h2><p>اقترح نقلة على الرقعة أو اختر أنك لا تعرف. لا تقييم ولا أسهم للمحرك قبل ذلك.</p><div className="review-answer">{self?<b dir="ltr">{moveSan(p.before.fen,self)}</b>:'لم تختر نقلة بعد'}</div><button className="primary" disabled={!self} onClick={()=>{setAlternative(self);setUnlocked(true)}}>تأكيد المحاولة وفتح التحليل</button><button onClick={()=>{setSelf(null);setUnlocked(true)}}>لا أعرف، افتح التحليل</button></>:<>
 <h2>مقارنة القرار</h2><p>نقلك الفعلي <b dir="ltr">{p.san}</b>. اختر على الرقعة بديلاً آخر للمقارنة بعد البحث المتعمق.</p>
 <div className="review-controls"><button className="primary" disabled={!!job||Object.keys(preview).length===source.plies.length} onClick={()=>void scan()}>فحص المباراة</button><button disabled={!!job} onClick={()=>void refine()}>تحليل متعمق</button><button disabled={!!job||!Object.values(preview).some(q=>!refined[q.ply]&&(q.proof||q.grade==='loss'||q.grade==='mate_change'))} onClick={()=>void refineCritical()}>تحسين اللحظات الحرجة</button>{job&&<button onClick={cancel}>إيقاف البحث</button>}</div>
 {progress&&<div className="review-notice" role="status">{progress}</div>}{err&&<div className="review-notice" role="alert">{err}</div>}
 {proof&&<div className="review-proof"><b>{proof.goal==='mate_one'?'فرصة مات بنقلة واحدة لم تُستغل':'النقلة سمحت برد يحقق مات فوراً'}</b><p>{proof.goal==='mate_one'?'كل حلول المات المباشر مثبتة بقواعد الرقعة.':'يوجد بديل يمنع جميع ردود المات الفوري؛ هذا دليل تكتيكي على الرقعة وليس ضماناً لفوز المباراة.'}</p><div className="review-controls">{proof.answers.slice(0,6).map(u=><button key={u} dir="ltr" onClick={()=>showLine([u],'بديل يحقق الهدف')}>{moveSan(p.before.fen,u)}</button>)}{proof.refutation[0]&&<button onClick={()=>showLine([p.played,proof.refutation[0]!],'رد المات المباشر')}>شاهد الرد</button>}</div>{proof.answers.length>6&&<small>و{proof.answers.length-6} بدائل أخرى مقبولة.</small>}</div>}
 {a&&<div data-testid="review-evaluation"><h3>تقييم من منظور {colors[p.side]}</h3><div className="review-scores"><div><small>أفضل مرشح في البحث</small><b dir="ltr">{a.best?scoreText(a.best.score):'—'}</b></div><div><small>النقلة الفعلية من الجذر نفسه</small><b dir="ltr">{a.played?scoreText(a.played.score):'—'}</b></div></div><p>{gradeText[a.grade]}{a.gap!==null?' · فرق '+a.gap+' جزءاً من البيدق':''}</p><small>{a.nodes.toLocaleString('en-US')} عقدة مطلوبة لكل بحث؛ النتائج تقديرية، والمات ليس رقماً من السنتيبيدق.</small>
 {a.best&&a.played&&<div className="review-controls"><button onClick={()=>showLine(a.played!.uci,'مسار النقلة الفعلية')}>مسار النقلة الفعلية</button></div>}
 <div className="review-pvs">{a.lines.map(pv=><button key={pv.rank} onClick={()=>showLine(pv.uci,'المسار '+pv.rank)}><b dir="ltr">{scoreText(pv.score)}</b><span dir="ltr">{pv.san.slice(0,7).join(' ')}</span></button>)}</div>
 </div>}
 {alternative&&<div className="review-alt"><b>بديلك: <span dir="ltr">{moveSan(p.before.fen,alternative)}</span></b>{proof&&<p>{proof.answers.includes(alternative)?'يحقق الهدف التكتيكي بدقة.':'لا يحقق الهدف التكتيكي المحدد.'}</p>}<button disabled={!!job||!refined[index]} onClick={()=>void alt()}>تحقق من البديل بالمحرك</button>{altResult&&<p>{gradeText[altResult.grade]}{altResult.line?' · '+scoreText(altResult.line.score):''}</p>}</div>}
 <button disabled={!bookReady||bookBusy||seen||(!proof&&!(preview[index]&&refined[index]&&stableConcern(preview[index]!,refined[index]!)))} onClick={()=>void save()}>{seen?'محفوظ في دفتر الأخطاء':'حفظ لحظة التعلم'}</button>
 <small className="review-small">الحكم العددي لا يثبت سبباً استراتيجياً؛ نسجل الدليل القانوني أو مقارنة مرشحين، لا تشخيصاً نفسياً للاعب.</small>
 </>}
 </section></div>
 <section className="review-panel timeline"><div className="timeline-head"><h2>سجل القرارات</h2><select aria-label="تصفية اللون" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">اللونان</option><option value="w">الأبيض</option><option value="b">الأسود</option></select></div><div className="timeline-list" dir="ltr">{source.plies.filter(v=>filter==='all'||v.side===filter).map(v=>{const q=unlocked?(refined[v.ply]??preview[v.ply]):undefined;return <button key={v.ply} data-ply={v.ply} disabled={!!job} aria-pressed={v.ply===index} onClick={()=>navigate(v.ply)}><b>{labelPly(v)}</b>{q&&<small>{q.proof?'هدف تكتيكي':q.grade==='loss'||q.grade==='mate_change'?'افحص':'مفحوص'}</small>}</button>})}</div></section>
 </>}
 {tab==='book'&&<><div className="review-summary"><div><span>بطاقات شخصية</span><b>{book.entries.length}</b></div><div><span>استرجاع مستحق</span><b>{book.entries.filter(e=>e.card.basis.kind==='exact'&&e.dueAt<=Date.now()).length}</b></div><div><span>اختبارات جديدة مكتملة</span><b>{book.entries.filter(e=>e.attempts.some(x=>x.kind==='transfer')).length}</b></div></div>
 <div className="review-grid notebook-grid"><section className="review-panel notebook-list"><h2>اللحظات المحفوظة</h2>{book.entries.length?book.entries.map(e=><button key={e.card.id} aria-pressed={selectedCard===e.card.id} onClick={()=>{setSelectedCard(e.card.id);setTask(null);setAnswerMessage('')}}><b>{skill(e.card.skill).title_ar}</b><small dir="ltr">{labelPly(e.card.ply)}</small><small>{e.card.basis.kind==='exact'?'مراجعة '+formatDate(e.dueAt):'مرشح للمقارنة'}</small></button>):<p>لا توجد أخطاء محفوظة. احفظ لحظة من مراجعة مباراة منتهية.</p>}<button disabled={!book.entries.length} onClick={()=>exportBook(book)}>تصدير الدفتر</button></section>
 {entry&&<section className="review-panel"><h2>{skill(entry.card.skill).title_ar}</h2><p>من مباراة {entry.card.sourceId.slice(0,8)} · {labelPly(entry.card.ply)}</p>{taskFen&&task?<><p>{goalText[task==='transfer'?t!.goal:entry.card.basis.kind==='exact'?entry.card.basis.proof.goal:'mate_one']}</p><ReviewBoard key={task+entry.card.id} fen={taskFen} flipped={readPosition(taskFen).turn==='b'} enabled busy={bookBusy} onMove={u=>void answer(u)}/><button disabled={bookBusy} onClick={()=>setTask(null)}>حفظ والعودة</button></>:<>
 {entry.card.basis.kind==='exact'?<><p>{goalText[entry.card.basis.proof.goal]}</p><button className="primary" disabled={bookBusy||entry.dueAt>Date.now()} onClick={()=>{setTask('recall');setAnswerMessage('')}}>استرجاع الوضعية</button><button disabled={bookBusy||!entry.card.transferId||!entry.attempts.some(v=>v.kind==='recall'&&v.correct)||entry.attempts.some(v=>v.kind==='transfer')} onClick={()=>void openTransfer(entry)}>{entry.transferOpenedAt?'استئناف اختبار جديد':'اختبار في وضعية جديدة'}</button><p className="review-small">الاستحقاق: {formatDate(entry.dueAt)} · {Intl.DateTimeFormat().resolvedOptions().timeZone}. الاسترجاع لا يرفع إتقان الأكاديمية.</p>{!entry.card.transferId&&<p>لا توجد وضعية جديدة مناسبة غير مكررة في البنك المحدود.</p>}</>:<><p>دليل محرك محدود على مقارنة مرشحين. راجع تسلسل النقلة الفعلية والمرشح؛ لا يوجد جواب وحيد معتمد أو تقييم تدريبي آلي.</p><ReviewBoard fen={entry.card.ply.before.fen} flipped={entry.card.ply.side==='b'} arrow={entry.card.basis.refined.best?.uci[0]??null}/><p dir="ltr">{entry.card.basis.refined.best?.san.join(' ')}</p></>}
 {answerMessage&&<p role="status" className="review-notice">{answerMessage}{entry.card.basis.kind==='exact'&&entry.attempts.at(-1)?.kind==='recall'&&entry.attempts.at(-1)?.correct===false&&<span> مثال قانوني: <b dir="ltr">{moveSan(entry.card.ply.before.fen,entry.card.basis.proof.answers[0]!)}</b>.</span>}</p>}{entry.attempts.length>0&&<div><h3>السجل</h3>{entry.attempts.slice(-5).map(v=><div key={v.id} className="notebook-attempt">{v.kind==='recall'?'استرجاع':'وضعية جديدة'} · {v.correct?'صحيح':'غير صحيح'} · {formatDate(v.at)}</div>)}</div>}
 </>}</section>}</div></>}
 </main></div>
}
