import React,{useEffect,useMemo,useRef,useState} from 'react';
import {CATALOG,labels,lesson} from '../../../packages/chess-learn/src/p06-catalog.ts';
import type {Category,LabLesson,Opening} from '../../../packages/chess-learn/src/p06-catalog.ts';
import {certificate,engineSnapshot,inspect,newRun} from '../../../packages/chess-learn/src/p06-state.ts';
import type {Book,Event,Run,Source} from '../../../packages/chess-learn/src/p06-state.ts';
import {readPosition,replayFen,replayLine,squareAt} from '../../../packages/chess-domain/src/rules.ts';
import {Brand,Piece,useAppearance} from './appearance.tsx';
import {ReviewBoard} from './ReviewBoard.tsx';
import {makeSession} from './engine.ts';
import {readLab,commitLab} from './lab-idb.ts';
import './review.css';
import './lab.css';
const sourceLabel:Record<Source,string>={learner:'أنت',proof:'دفاع مثبت',book:'فرع تعليمي',model:'رد تدريبي محدود',engine:'Stockfish'};
const limitText=(l:LabLesson)=>l.mode==='proof'?Math.ceil(l.plies/2)+' نقلة كحد أقصى':l.turns+' نقلات لك';
const sideText=(l:LabLesson)=>l.side==='w'?'الأبيض':'الأسود';
function MiniBoard({l}:{l:LabLesson}){const p=useMemo(()=>readPosition(l.fen),[l.fen]);return <div className="lab-mini" dir="ltr" aria-hidden="true">{Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),col=i%8,s=squareAt(row,col,l.side==='b'),x=p.pieces.find(v=>v.square===s);return <span className={(row+col)%2?'dark':'light'} key={s}>{x&&<Piece color={x.color} kind={x.type}/>}</span>})}</div>}
function OpeningTree({l}:{l:Opening}){
 const [branch,setBranch]=useState<0|1>(0),[ply,setPly]=useState(0);
 const path=l.lines[branch]!,san=replayLine(l.fen,path.uci),fen=replayFen(l.fen,path.uci.slice(0,ply));
 return <section className="lab-tree learn-card" data-testid="opening-tree"><h3>شجرة الأفكار</h3><p className="learn-small">خطّان توضيحيان لا يلزمانك بالحفظ. اختر فرعاً ثم أي نقلة لمعاينة وضعيتها.</p>
 <div className="lab-branches">{l.lines.map((v,i)=><button key={v.title} aria-pressed={branch===i} onClick={()=>{setBranch(i as 0|1);setPly(0)}}>{v.title}</button>)}</div>
 <div className="lab-tree-moves" dir="ltr"><button aria-label="الوضعية الابتدائية" aria-pressed={ply===0} onClick={()=>setPly(0)}>0</button>{san.map((m,i)=><button aria-pressed={ply===i+1} key={i} onClick={()=>setPly(i+1)}>{m}</button>)}</div>
 <div className="lab-preview"><ReviewBoard fen={fen} flipped={l.side==='b'} label="رقعة معاينة الفرع" {...(ply?{lastMove:path.uci[ply-1]!}:{})}/></div>
 <div className="learn-actions"><button disabled={!ply} onClick={()=>setPly(p=>p-1)}>السابق</button><button disabled={ply===path.uci.length} onClick={()=>setPly(p=>p+1)}>التالي</button><span dir="ltr">{ply}/{path.uci.length}</span></div></section>
}
function download(book:Book){const u=URL.createObjectURL(new Blob([JSON.stringify(book,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='atelier-lab-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
export function Lab({theme,onBack}:{theme:string;onBack:()=>void}){
 const {cue}=useAppearance(),[book,setBook]=useState<Book|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [category,setCategory]=useState<Category>('endgame'),[filter,setFilter]=useState('all'),[selected,setSelected]=useState('E01'),[variant,setVariant]=useState<0|1>(0),[shownHint,setShownHint]=useState(false),[preview,setPreview]=useState<number|null>(null),[abandon,setAbandon]=useState(false),[engineStatus,setEngineStatus]=useState<'idle'|'thinking'|'error'>('idle');
 const detailRef=useRef<HTMLElement|null>(null),listRef=useRef<HTMLElement|null>(null);
 const working=useRef(false),session=useRef(makeSession()),mounted=useRef(true),bookRef=useRef<Book|null>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;session.current.close()}},[]);
 async function load(){if(working.current)return;working.current=true;setBusy(true);setError('');try{const b=await readLab();bookRef.current=b;if(mounted.current)setBook(b)}catch(e){if(mounted.current)setError('تعذر استرجاع المختبر. لم تُحذف البيانات: '+String(e))}finally{working.current=false;if(mounted.current)setBusy(false)}}
 useEffect(()=>{void load()},[]);
 const run=book?.active??null,v=useMemo(()=>run?inspect(run):null,[run]);
 const results=useMemo(()=>book?.history.map(r=>({r,v:inspect(r)}))??[],[book?.history]);
 async function act(e:Event,expected?:number){
  const b=bookRef.current;if(!b||working.current||expected!==undefined&&b.revision!==expected)return false;
  working.current=true;setBusy(true);setError('');
  try{const n=await commitLab(b.revision,e);bookRef.current=n;if(mounted.current){setBook(n);if(e.type==='move'){const next=n.active?inspect(n.active):null;cue(next?.status==='success'?'correct':next?.status==='failed'?'incorrect':e.move.source==='learner'?'move':'branch')}else if(e.type==='hint')cue('hint')}return true}
  catch(e){if(mounted.current)setError('تعذر حفظ العملية؛ لم تُستبدل البيانات. استرجع المحفوظ ثم أعد المحاولة: '+String(e));return false}
  finally{working.current=false;if(mounted.current)setBusy(false)}
 }
 useEffect(()=>{
  if(!run||!v?.next||v.status!=='playing'||!book){setEngineStatus('idle');return;}
  const revision=book.revision,request=v.next,abort=new AbortController();
  if(request.source==='engine'){
   setEngineStatus('thinking');
   void session.current.search(engineSnapshot(run,v),{nodes:15000,multiPV:1,timeoutMs:20000,signal:abort.signal}).then(async r=>{
    if(abort.signal.aborted)return;
    if(!r.bestmove)throw Error('reply_missing');const ok=await act({type:'move',move:{source:'engine',uci:r.bestmove}},revision);if(!abort.signal.aborted)setEngineStatus(ok?'idle':'error')
   }).catch(e=>{if(!abort.signal.aborted&&mounted.current){setEngineStatus('error');setError('تعذر رد Stockfish المحلي. لا توجد نقلة بديلة مزيفة. '+String(e))}})
  }else{
   setEngineStatus('idle');const t=setTimeout(()=>{if(!abort.signal.aborted&&request.uci)void act({type:'move',move:{source:request.source,uci:request.uci}},revision)},180);
   return()=>{abort.abort();clearTimeout(t)}
  }
  return()=>{abort.abort();session.current.cancel()}
 },[run?.id,run?.moves.length,book?.revision,retry]);
 function pickCategory(c:Category){setCategory(c);setFilter('all');setSelected(CATALOG.find(l=>l.category===c)!.id);setVariant(0)}
 function start(l:LabLesson){setPreview(null);setShownHint(false);setAbandon(false);setEngineStatus('idle');void act({type:'start',run:newRun(l.id,crypto.randomUUID(),Date.now(),variant)})}
 async function archive(end:boolean){if(await act({type:'archive',abandon:end})){setPreview(null);setShownHint(false);setAbandon(false);setEngineStatus('idle')}}
 function back(){if(working.current)return;session.current.cancel();onBack()}
 const header=<header className="top"><Brand subtitle="مختبر الشطرنج"/><div className="header-actions"><button disabled={busy} onClick={back}>العودة للأكاديمية</button></div></header>;
 const warning=error&&<div className="learn-error" role="alert">{error}<div className="learn-actions"><button disabled={busy||engineStatus==='thinking'} onClick={()=>void load()}>استعادة المحفوظ</button>{v?.next&&engineStatus!=='thinking'&&<button disabled={busy} onClick={()=>setRetry(x=>x+1)}>إعادة رد الخصم</button>}</div></div>;
 if(!book)return <div className="app academy lab" data-theme={theme}>{header}<main className="academy-main"><h1>مختبر الشطرنج</h1>{warning||<p role="status">استعادة التدريب…</p>}</main></div>;
 if(run&&v){
  const l=v.lesson,can=v.status==='playing'&&v.turn===l.side&&!busy&&preview===null,last=preview===null?run.moves.at(-1)?.uci:preview>0?run.moves[preview-1]?.uci:undefined,fen=preview===null?v.fen:replayFen(l.fen,run.moves.slice(0,preview).map(m=>m.uci));
  return <div className="app academy lab" data-theme={theme}>{header}<main className="academy-main"><div className="academy-head"><div><span className="academy-kicker">{labels[l.category]} · {l.level}</span><h1>{l.title}</h1><p>{l.summary}</p></div><span className="lab-count" data-testid="lab-counter"><b>{v.ownMoves}/{v.limit}</b> نقلاتك</span></div>{warning}
  <div className="lab-session"><section className="lab-board-panel"><div className="lab-player"><span>{sideText(l)} · أنت</span><b>{v.status!=='playing'?'انتهت المحاولة':v.turn===l.side?'دورك':'دور الخصم'}</b></div>
  <ReviewBoard fen={fen} flipped={l.side==='b'} label="رقعة المختبر" enabled={can} busy={busy} showTargets={false} {...(last?{lastMove:last}:{})} onMove={u=>{setShownHint(false);void act({type:'move',move:{source:'learner',uci:u}})}}/>
  <div className="lab-player"><span>{l.mode==='engine'?'Stockfish 19 Lite':l.mode==='proof'?'دفاع بالبرهان المحدود':'خصم تدريب الافتتاحيات'}</span><b>{v.next?.source==='engine'&&engineStatus==='thinking'?'يحسب…':v.next?'رد الخصم':' '}</b></div>
  {preview!==null&&<div className="lab-review-banner">معاينة محفوظة · لا يمكنك تغيير النقلات <button onClick={()=>setPreview(null)}>العودة للوضعية الحالية</button></div>}
  <section className="learn-card lab-move-log"><h2>سجل النقلات</h2><div className="lab-tree-moves" dir="ltr"><button aria-label="بداية المحاولة" aria-pressed={preview===0} onClick={()=>setPreview(0)}>0</button>{v.san.map((m,i)=><button key={i} aria-pressed={preview===i+1} onClick={()=>setPreview(i+1)} title={sourceLabel[run.moves[i]!.source]}>{i+1}. {m}<small>{sourceLabel[run.moves[i]!.source]}</small></button>)}</div></section></section>
  <aside className="learn-card lab-coach"><h2>هدف التدريب</h2><p>{l.summary}</p><div className="lab-progress" role="progressbar" aria-label="النقلات المستعملة" aria-valuenow={v.ownMoves} aria-valuemin={0} aria-valuemax={v.limit}><i style={{width:(v.ownMoves/v.limit*100)+'%'}}/></div>
  {v.criteria.length>0&&<ul className="lab-criteria">{v.criteria.map(c=><li key={c.label}><span aria-hidden="true">{c.met?'✓':'○'}</span>{c.label}<small>{c.met?'متحقق':'قيد العمل'}</small></li>)}</ul>}
  {l.mode==='opening'&&<p className="lab-policy" data-testid="opening-policy">{v.offbook?'خارج الخط المحفوظ · نواصل تدريب الفكرة برد قانوني مبني على المادة والتطوير، وليس أفضل نقلة مؤكدة.':'الفرع التعليمي مفتوح؛ تستطيع لعب أي نقلة قانونية.'}</p>}
  {l.mode==='proof'&&<p className="lab-policy">تُقبل كل نقلة تضمن الهدف ضمن الحد المحدد، ويختار الخصم دفاعاً يؤخر تحقيقه. عند فقدان الضمان قد يعرض ردّاً مضاداً.</p>}
  {l.mode==='engine'&&<p className="lab-policy">محرك محلي فعلي · 15,000 عقدة لكل رد · لا نقلات وهمية عند الفشل. ليست محاكاة تصنيف Elo.</p>}
  {v.status==='playing'&&<><div className="learn-actions"><button disabled={!can||shownHint} onClick={async()=>{if(await act({type:'hint'}))setShownHint(true)}}>تلميح الخطة</button><button disabled={busy} onClick={()=>setAbandon(true)}>إنهاء المحاولة</button></div>{shownHint&&<div className="lab-hint" role="status">{l.hint}</div>}{abandon&&<div className="lab-hint" role="alert">ستُحفظ المحاولة كمتروكة، لا كنجاح.<div className="learn-actions"><button disabled={busy} onClick={()=>{session.current.cancel();void archive(true)}}>تأكيد الإنهاء</button><button onClick={()=>setAbandon(false)}>متابعة التدريب</button></div></div>}</>}
  {v.status!=='playing'&&<div className={'lab-result '+v.status} role="status" data-testid="lab-result"><strong>{v.status==='success'?'تم تحقيق الهدف':'لم يتحقق الهدف'}</strong><p>{v.message}</p><div className="lab-explanation"><b>الفكرة</b><p>{l.hint}</p>{l.mode==='proof'&&<><small>نقلات البداية التي تضمن الهدف ضمن الحد:</small><div className="lab-answer-list" dir="ltr">{certificate(l).nodes[certificate(l).root]?.wins.slice(0,8).map(u=><code key={u}>{readPosition(l.fen).legal.find(m=>m.uci===u)?.san??u}</code>)}</div></>}</div><small>التلميحات: {run.hints} · نتيجة تعليمية محلية، لا تُرفع إلى إتقان الأكاديمية.</small><div className="learn-actions"><button className="primary" disabled={busy} onClick={()=>void archive(false)}>حفظ النتيجة والعودة</button></div></div>}
  <p className="learn-small" role="status">{busy?'جارٍ تثبيت العملية…':'كل نقلة محفوظة محلياً.'}</p>
  </aside></div></main></div>
 }
 const shown=CATALOG.filter(l=>l.category===category&&(filter==='all'||l.mode===filter||l.level===filter||l.mode==='proof'&&l.goal===filter)),current=shown.find(l=>l.id===selected)??shown[0],successes=results.filter(x=>x.v.status==='success').length;
 return <div className="app academy lab" data-theme={theme}>{header}<main className="academy-main"><div className="lab-hero"><div><h1>مختبر الشطرنج</h1><p>حوّل المعرفة إلى قرارات على الرقعة. اختر هدفاً، واجه دفاعاً فعلياً، ثم راجع ما تحقق.</p><div className="lab-hero-stats"><span><b>{CATALOG.length}</b> درس وموقف</span><span><b>{successes}</b> أهداف محققة</span><span><b>{results.length}</b> محاولة محفوظة</span></div></div><div className="lab-hero-art" aria-hidden="true"><Piece color="w" kind="r"/><Piece color="b" kind="n"/><Piece color="w" kind="q"/></div></div>{warning}
 <div className="lab-tabs" aria-label="أقسام المختبر">{(['endgame','opening','scenario'] as Category[]).map(c=><button key={c} aria-pressed={category===c} onClick={()=>pickCategory(c)}><Piece color="w" kind={c==='endgame'?'r':c==='opening'?'n':'q'}/><span>{labels[c]}<small>{CATALOG.filter(l=>l.category===c).length} وحدات</small></span></button>)}</div>
 <div className="lab-catalog"><section ref={listRef} className="learn-card"><div className="lab-section-head"><h2>{labels[category]}</h2><label>تصفية <select aria-label="تصفية المختبر" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">الكل</option><option value="أساسي">أساسي</option><option value="متوسط">متوسط</option><option value="متقدم">متقدم</option>{category==='endgame'&&<><option value="mate">مات</option><option value="secure-promotion">ترقية آمنة</option><option value="draw">دفاع وتعادل</option></>}{category==='scenario'&&<><option value="proof">هدف مثبت</option><option value="engine">Stockfish</option></>}</select></label></div>
 <div className="lab-lessons">{shown.map(l=><button className="lab-lesson" key={l.id} data-testid={'lesson-'+l.id} aria-pressed={current?.id===l.id} onClick={()=>{setSelected(l.id);setVariant(0);if(matchMedia('(max-width: 710px)').matches)detailRef.current?.scrollIntoView({block:'start',behavior:'instant'})}}><MiniBoard l={l}/><div><b>{l.title}</b><span>{l.level} · {limitText(l)}</span><small>{results.some(r=>r.r.lessonId===l.id&&r.v.status==='success')?'✓ هدف محقق سابقاً':l.mode==='engine'?'محرك حقيقي':l.mode==='opening'?'خطة وبدائل':'هدف مثبت'}</small></div></button>)}{!shown.length&&<p>لا توجد وحدات بهذه التصفية.</p>}</div></section>
 <div>{current&&<section ref={detailRef} className="learn-card lab-detail"><button className="lab-return-list" onClick={()=>listRef.current?.scrollIntoView({block:'start',behavior:'instant'})}>قائمة الدروس</button><h2>{current.title}</h2><p>{current.summary}</p><div className="lab-detail-meta"><span>{sideText(current)}</span><span>{limitText(current)}</span><span>{current.level}</span></div>
 <div className="lab-preview"><ReviewBoard key={current.id} fen={current.fen} flipped={current.side==='b'} label="رقعة بداية الدرس"/></div>
 {current.mode==='opening'&&<label className="lab-select">اختر فرع الخصم المفضل<select aria-label="فرع الخصم" value={variant} onChange={e=>setVariant(Number(e.target.value) as 0|1)}>{current.lines.map((v,i)=><option key={i} value={i}>{v.title}</option>)}</select></label>}
 {current.mode==='engine'&&<p className="learn-small">يحتاج محرك Stockfish المحلي المجهز في المشروع. عند غياب المحرك يبقى التدريب محفوظاً ويمكن إعادة المحاولة.</p>}<button disabled={busy} className="primary lab-start" data-testid="start-lab" onClick={()=>start(current)}>ابدأ التدريب</button></section>}{current?.mode==='opening'&&<OpeningTree key={current.id} l={current}/>}</div></div>
 <section className="learn-card lab-history"><h2>محاولات المختبر</h2>{results.length?results.slice(-8).reverse().map(({r,v})=><div className="history-row" key={r.id}><div>{lesson(r.lessonId).title}<span> · {r.hints} تلميحات · {v.ownMoves} نقلات</span></div><b>{v.status==='success'?'تحقق الهدف':v.status==='abandoned'?'متروكة':'لم يتحقق'}</b></div>):<p className="learn-small">لا توجد محاولات مسجلة بعد.</p>}<button disabled={busy} onClick={()=>download(book)}>تصدير سجل المختبر</button></section><p className="learn-small">محتوى تدريبي داخلي متحقق آلياً؛ مراجعة المدرب المستقل غير مكتملة. نتائج المختبر ليست تصنيفاً ولا شهادة إتقان.</p>
 </main></div>
}
