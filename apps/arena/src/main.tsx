import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {readPosition,squareAt} from '../../../packages/chess-domain/src/rules.ts';
import type {Color,Square,Promotion} from '../../../packages/chess-domain/src/rules.ts';
import './style.css';
type Account={id:string;name:string;rating:number;ratedGames:number};
type Match={id:string;mode:'casual'|'competitive';preset:string;phase:'waiting'|'active'|'ended'|'adjudication'|'cancelled'|'void';revision:number;serverTime:number;ownColor:Color;white:Account;black:Account|null;fen:string;turn:Color;check:boolean;clock:{w:number;b:number};increment:number;moves:{uci:string;san:string;color:Color;fullmove:number}[];offer:Color|null;claims:{threefold:boolean;fifty:boolean};result:{score:string;reason:string}|null;pending:{beneficiary:Color;cause:string}|null;rating:{delta:number;whiteBefore:number;blackBefore:number;score:string}|null;report:{id:string;category:string;state:string;resolution:string|null;appeal:string|null}|null};
type History={id:string;mode:Match['mode'];preset:string;phase:Match['phase'];updated:number};
type Action={type:'move';uci:string}|{type:'resign'|'offer'|'cancel'}|{type:'answer';accept:boolean}|{type:'claim';basis:'threefold'|'fifty';uci?:string};
type Request={op:string;revision:number;action:Action};
type Snapshot={state:Match;received:number};
const labels:Record<string,string>={waiting:'في انتظار الخصم',active:'المباراة جارية',ended:'المباراة انتهت',adjudication:'مراجعة تحكيمية مطلوبة',cancelled:'أُلغيت الدعوة',void:'أُغلقت دون تصنيف',casual:'ودية',competitive:'تنافسية تجريبية',checkmate:'كش مات',stalemate:'ردب',dead_material:'استحالة المات',dead_proven:'استحالة المات المثبتة',fivefold:'تكرار خمس مرات',seventy_five:'قاعدة 75 نقلة',threefold_claim:'مطالبة بالتكرار',fifty_move_claim:'قاعدة 50 نقلة',agreement:'تعادل بالاتفاق',resignation:'استسلام',flag:'انتهاء الوقت',flag_impossible:'انتهاء الوقت — استحالة المات',resignation_impossible:'استسلام — استحالة المات',open:'قيد المراجعة',reviewed:'تمت المراجعة',appealed:'قيد مراجعة الاعتراض',closed:'مراجعة نهائية'};
const errors:Record<string,string>={authentication_required:'رمز الدخول غير صالح.',stale_revision:'تغيرت المباراة؛ راجع الوضعية الجديدة.',wrong_turn:'ليس دورك.',illegal_move:'هذه النقلة غير قانونية.',promotion_required:'اختر قطعة الترقية.',active_match_exists:'لديك مباراة أو دعوة نشطة بالفعل.',invite_unavailable:'الدعوة غير متاحة.',self_join:'لا يمكنك الانضمام إلى دعوتك الخاصة.',not_active:'المباراة لم تعد نشطة.',invalid_claim:'لا تتحقق شروط المطالبة.',operation_conflict:'معرّف الطلب مستعمل سابقاً.',report_exists:'سبق إرسال بلاغ لهذه المباراة.',server_clock_unavailable:'توقيت الخادم غير متاح؛ لا تُرسل نقلات جديدة.'};
const describe=(s:string)=>labels[s]??s;
const opposite=(c:Color):Color=>c==='w'?'b':'w';
const names={p:'بيدق',n:'حصان',b:'فيل',r:'رخ',q:'وزير',k:'ملك'};
const op=()=>crypto.randomUUID();
class ApiError extends Error{constructor(public code:string,public state?:Match){super(code)}}
async function api<T>(token:string,path:string,body?:unknown):Promise<T>{
 const res=await fetch('/api/p09'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(7000)});
 const data=await res.json();
 if(!res.ok)throw new ApiError(data.error??'server_error',data.state);
 return data as T;
}
function timeText(ms:number){const total=Math.ceil(Math.max(0,ms)/1000);return String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0')}
function Piece({color,kind}:{color:Color;kind:string}){return <img src={'/art/pieces/studio-'+color+'-'+kind+'.svg'} alt="" draggable={false} className="piece"/>}
function Player({account,color,clock,active,own}:{account:Account|null;color:Color;clock:number;active:boolean;own:boolean}){
 return <div className={'player '+(active?'active':'')}><div className="avatar"><Piece color={color} kind="n"/></div><div className="player-name"><strong>{account?.name??'بانتظار لاعب'}</strong><small>{own?'أنت · ':''}{color==='w'?'الأبيض':'الأسود'}</small></div><span className={'clock '+(clock<20000?'urgent':'')} dir="ltr">{timeText(clock)}</span></div>
}
function App(){
 const [credential,setCredential]=useState(''),[token,setToken]=useState(''),[account,setAccount]=useState<Account|null>(null),[history,setHistory]=useState<History[]>([]);
 const [snap,setSnap]=useState<Snapshot|null>(null),[connected,setConnected]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [mode,setMode]=useState<Match['mode']>('casual'),[preset,setPreset]=useState('5+3'),[code,setCode]=useState('');
 const [selected,setSelected]=useState<Square|null>(null),[promotion,setPromotion]=useState<{from:Square;to:Square}|null>(null),[pending,setPending]=useState<Request|null>(null);
 const [confirm,setConfirm]=useState<Action|null>(null),[now,setNow]=useState(performance.now()),[category,setCategory]=useState('assistance'),[details,setDetails]=useState(''),[reportOpen,setReportOpen]=useState(false),[copied,setCopied]=useState(false);
 const [claimBasis,setClaimBasis]=useState<'threefold'|'fifty'|null>(null),[claimMove,setClaimMove]=useState('');
 const session=useRef(0),matchRef=useRef<string|null>(null),locked=useRef(false),createOp=useRef<string|null>(null);
 const m=snap?.state;const position=useMemo(()=>m?readPosition(m.fen):null,[m?.fen]);
 const last=m?.moves.at(-1)?.uci??'';
 function accept(state:Match){
  const received=performance.now();
  if(matchRef.current!==state.id)return;
  setSnap(old=>old&&old.state.id===state.id&&(old.state.revision>state.revision||old.state.revision===state.revision&&(old.state.serverTime>state.serverTime||old.state.phase==='cancelled'&&state.phase==='waiting'||old.state.phase==='void'&&state.phase==='adjudication'))?old:{state,received});
  setNow(received);setConnected(true);
 }
 function open(state:Match){matchRef.current=state.id;setSnap(null);setSelected(null);setPromotion(null);setPending(null);setConfirm(null);setClaimBasis(null);setClaimMove('');setReportOpen(false);setDetails('');setCopied(false);accept(state)}
 function showError(e:unknown){if(e instanceof ApiError){if(e.state)accept(e.state);setError(errors[e.code]??'تم رفض الطلب: '+e.code);if(e.code==='server_clock_unavailable')setConnected(false)}else{setConnected(false);setError('الاتصال منقطع أو لم يصل التأكيد. أعد المحاولة بعد عودة الاتصال.')}}
 async function login(e:React.FormEvent){e.preventDefault();if(locked.current)return;locked.current=true;setBusy(true);setError('');const sessionId=++session.current,t=credential.trim();
  try{const data=await api<{account:Account;current:Match|null;history:History[]}>(t,'/me');if(sessionId!==session.current)return;setToken(t);setCredential('');setAccount(data.account);setHistory(data.history);setConnected(true);if(data.current)open(data.current)}
  catch(e){showError(e)}finally{locked.current=false;setBusy(false)}
 }
 async function refreshLobby(){const gen=session.current;const data=await api<{account:Account;current:Match|null;history:History[]}>(token,'/me');if(gen!==session.current)return;setAccount(data.account);setHistory(data.history);setConnected(true);if(data.current)open(data.current)}
 function logout(){session.current++;matchRef.current=null;setToken('');setAccount(null);setHistory([]);setSnap(null);setConnected(false);setPending(null);setError('');createOp.current=null}
 useEffect(()=>{if(!token||!m?.id)return;let dead=false;let timer:ReturnType<typeof setTimeout>;const id=m.id;
  async function poll(){try{const data=await api<{state:Match}>(token,'/matches/'+id);if(!dead&&matchRef.current===id)accept(data.state)}catch(e){if(!dead&&matchRef.current===id){setConnected(false);if(e instanceof ApiError&&e.code==='server_clock_unavailable')setError(errors[e.code]!)}}finally{if(!dead)timer=setTimeout(poll,750)}}
  timer=setTimeout(poll,500);return()=>{dead=true;clearTimeout(timer)}
 },[token,m?.id]);
 useEffect(()=>{const t=setInterval(()=>setNow(performance.now()),100);return()=>clearInterval(t)},[]);
 useEffect(()=>{setSelected(null);setPromotion(null);setConfirm(null);setClaimBasis(null);setClaimMove('')},[m?.id,m?.revision,m?.phase]);
 async function task(fn:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError('');try{await fn()}catch(e){showError(e)}finally{locked.current=false;setBusy(false)}}
 async function create(){await task(async()=>{createOp.current??=op();try{const data=await api<{state:Match}>(token,'/matches',{mode,preset,op:createOp.current});createOp.current=null;open(data.state)}catch(e){if(e instanceof ApiError)createOp.current=null;throw e}})}
 async function join(e:React.FormEvent){e.preventDefault();await task(async()=>{const data=await api<{state:Match}>(token,'/join',{code:code.trim().toLowerCase()});setCode('');open(data.state)})}
 async function send(action:Action,retry?:Request){
  if(!m||locked.current)return;const id=m.id,request=retry??{op:op(),revision:m.revision,action};setPending(request);setConfirm(null);setPromotion(null);setSelected(null);
  await task(async()=>{try{const data=await api<{state:Match}>(token,'/matches/'+id+'/command',request);accept(data.state);setPending(null)}catch(e){if(e instanceof ApiError)setPending(null);throw e}})
 }
 function moveFocus(e:React.KeyboardEvent<HTMLButtonElement>,i:number){
  const offset:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
  const delta=offset[e.key];if(delta===undefined)return;
  e.preventDefault();const target=i+delta;
  if(target<0||target>=64||(Math.abs(delta)===1&&Math.floor(target/8)!==Math.floor(i/8)))return;
  const grid=e.currentTarget.parentElement;const next=grid?.children[target] as HTMLButtonElement|undefined;next?.focus();
 }
 function choose(sq:Square){
  if(!m||!position||m.phase!=='active'||!connected||busy||pending||m.turn!==m.ownColor)return;
  const own=position.pieces.find(p=>p.square===sq)?.color===m.ownColor;
  if(own){setSelected(selected===sq?null:sq);return}
  if(!selected)return;
  const possible=position.legal.filter(l=>l.from===selected&&l.to===sq);
  if(!possible.length){setSelected(null);return}
  if(possible.some(l=>l.promotion)){setPromotion({from:selected,to:sq});return}
  void send({type:'move',uci:selected+sq});
 }
 const own=m?.ownColor??'w',other=opposite(own);
 const projected=(color:Color)=>m?Math.max(0,m.clock[color]-(m.phase==='active'&&m.turn===color?Math.max(0,now-(snap?.received??now)):0)):0;
 const legal=selected&&position?position.legal.filter(l=>l.from===selected).map(l=>l.to):[];
 const playable=!!m&&m.phase==='active'&&connected&&!busy&&!pending;
 const canReturn=!!m&&['ended','cancelled','void'].includes(m.phase);
 async function copyInvite(){if(!m)return;try{await navigator.clipboard.writeText(m.id);setCopied(true)}catch{setError('انسخ رمز الدعوة الظاهر يدوياً.')}}
 const reportState=m?.report;
 return <main className="shell"><header className="header"><div className="brand"><span className="brand-mark"><Piece color="w" kind="n"/></span><div><strong>CHECKMATE ATELIER</strong><span>ساحة اللعب المتصل</span></div></div><div className="header-right">{token&&<><span className={'connection '+(connected?'good':'lost')}><i/>{connected?'متصل':'إعادة الاتصال'}</span><button className="quiet" disabled={busy} onClick={logout}>خروج</button></>}</div></header>
 {error&&<div className="notice error" role="alert">{error}<button aria-label="إغلاق التنبيه" onClick={()=>setError('')}>×</button></div>}
 {!token?<section className="login-layout"><div className="hero"><div className="hero-pieces"><Piece color="b" kind="k"/><Piece color="w" kind="n"/></div><div className="hero-copy"><span className="eyebrow">ARENA</span><h1>كل نقلة<br/>تصنع الفارق.</h1><p>مواجهة لاعب حقيقي، رقعة واحدة وساعة يتحكم فيها الخادم.</p></div></div><form className="panel entrance" onSubmit={login}><span className="eyebrow">PRIVATE ARENA</span><h2>ادخل الساحة</h2><p>أدخل رمز الحساب الخاص الذي يصدره مشغّل الخادم.</p><label htmlFor="credential">رمز الدخول</label><input id="credential" type="password" autoComplete="off" spellCheck={false} dir="ltr" value={credential} onChange={e=>setCredential(e.target.value)} required maxLength={97}/><button className="primary" disabled={busy}>{busy?'جارٍ الاتصال…':'دخول'}</button><p className="policy">بيئة اختبار محلية خاصة. لا يُحفظ رمز الدخول في المتصفح.</p></form></section>
 :!m?<section className="lobby"><div className="panel lobby-intro"><div><span className="eyebrow">ARENA LOBBY</span><h1>مرحباً، {account?.name}</h1><p>اختر مباراة ودية أو تنافسية تجريبية، وشارك رمز الدعوة مع خصمك.</p></div><div className="rating"><small>تصنيف تجريبي · غير رسمي</small><strong dir="ltr">{account?.rating}</strong><span>{account?.ratedGames} مباريات مصنفة</span></div></div><div className="lobby-grid"><section className="panel entrance"><h2>مباراة جديدة</h2><div className="choices">{(['casual','competitive'] as const).map(v=><button key={v} className={mode===v?'chosen':''} aria-pressed={mode===v} disabled={busy} onClick={()=>{setMode(v);createOp.current=null}}>{describe(v)}</button>)}</div><h3>الزمن</h3><div className="choices clocks">{['3+2','5+3','10+5'].map(v=><button key={v} className={preset===v?'chosen':''} aria-pressed={preset===v} disabled={busy} onClick={()=>{setPreset(v);createOp.current=null}} dir="ltr">{v}</button>)}</div><button className="primary" disabled={busy} onClick={create}>إنشاء دعوة</button><p className="policy">الوقت يستمر عند انقطاع الاتصال. لا تلميحات أو تحليل في الساحة.</p></section>
 <form className="panel entrance" onSubmit={join}><h2>انضم إلى خصم</h2><label htmlFor="invite">رمز الدعوة</label><input id="invite" dir="ltr" value={code} onChange={e=>setCode(e.target.value)} maxLength={32} required spellCheck={false} placeholder="32 characters"/><button className="primary" disabled={busy}>انضمام</button><button type="button" className="quiet" disabled={busy} onClick={()=>void task(refreshLobby)}>استعادة مباراة / تحديث</button></form></div>
 <section className="panel history"><h2>مبارياتي</h2>{history.length?history.map(h=><button key={h.id} className="history-row" disabled={busy} onClick={()=>void task(async()=>open((await api<{state:Match}>(token,'/matches/'+h.id)).state))}><span>{describe(h.mode)} · <bdi>{h.preset}</bdi></span><span>{describe(h.phase)}</span><span>←</span></button>):<p>لا مباريات مسجلة بعد.</p>}</section></section>
 :<section className="match"><div className="match-heading"><div><span className="eyebrow">LIVE ARENA</span><h1>{describe(m.phase)}</h1><p>{describe(m.mode)} · <bdi>{m.preset}</bdi> {m.check&&m.phase==='active'?' · كش!':''}</p></div><div className="status-chip">{m.phase==='active'?(m.turn===own?'دورك':'دور الخصم'):describe(m.phase)}</div></div>
 <div className="match-grid"><section className="board-side"><Player account={other==='w'?m.white:m.black} color={other} clock={projected(other)} active={m.phase==='active'&&m.turn===other} own={false}/>
 <div className="board-frame"><div className="board" dir="ltr" aria-label="رقعة الشطرنج">{Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),col=i%8,sq=squareAt(row,col,own==='b'),p=position?.pieces.find(v=>v.square===sq);return <button key={sq} type="button" data-square={sq} className={'square '+((row+col)%2?'dark':'light')+(selected===sq?' selected':'')+((last.slice(0,2)===sq||last.slice(2,4)===sq)?' last':'')+(legal.includes(sq)?' legal':'')+(p?.type==='k'&&p.color===m.turn&&m.check?' check':'')} aria-label={sq+(p?' '+names[p.type]+' '+(p.color==='w'?'أبيض':'أسود'):'')} aria-pressed={selected===sq} disabled={!playable||m.turn!==own} onKeyDown={e=>moveFocus(e,i)} onClick={()=>choose(sq)}>{col===0&&<span className="rank">{sq[1]}</span>}{row===7&&<span className="file">{sq[0]}</span>}{p&&<Piece color={p.color} kind={p.type}/>}</button>})}</div>
 {promotion&&<div className="promotion" role="dialog" aria-label="ترقية البيدق"><h3>اختر الترقية</h3><div>{(['q','r','b','n'] as Promotion[]).map(p=><button key={p} aria-label={names[p]} onClick={()=>void send({type:'move',uci:promotion.from+promotion.to+p})}><Piece color={own} kind={p}/></button>)}</div><button onClick={()=>setPromotion(null)}>إلغاء</button></div>}</div>
 <Player account={own==='w'?m.white:m.black} color={own} clock={projected(own)} active={m.phase==='active'&&m.turn===own} own/></section>
 <aside className="panel match-side">
 {m.phase==='waiting'&&<div className="invitation"><h2>ادعُ خصمك</h2><p>رمز خاص للاعب واحد. تبدأ الساعة عند الانضمام.</p><input aria-label="رمز الدعوة الخاص" readOnly value={m.id} dir="ltr" onFocus={e=>e.target.select()}/><button className="primary" onClick={copyInvite}>{copied?'تم النسخ':'نسخ الدعوة'}</button><button disabled={busy||!connected||!!pending} onClick={()=>setConfirm({type:'cancel'})}>إلغاء الدعوة</button></div>}
 {m.result&&<div className="result"><span className="eyebrow">RESULT</span><strong dir="ltr">{m.result.score}</strong><p>{describe(m.result.reason)}</p>{m.rating&&<p>تغير التصنيف: <bdi>{(own==='w'?m.rating.delta:-m.rating.delta)>0?'+':''}{own==='w'?m.rating.delta:-m.rating.delta}</bdi></p>}</div>}
 {m.phase==='adjudication'&&<div className="notice">الحكم الآلي غير حاسم؛ أُوقفت الساعة. لا تُمنح نقاط حتى حل الحالة. يستطيع المشغّل إغلاق الحالة دون تصنيف.</div>}
 <div className="moves"><h2>النقلات <small>{m.moves.length}</small></h2><div className="move-list" dir="ltr">{m.moves.length===0?<p dir="rtl">تظهر النقلات هنا.</p>:Array.from({length:Math.ceil(m.moves.length/2)},(_,i)=><div key={i} className="move-row"><span>{i+1}.</span><b>{m.moves[i*2]?.san}</b><b>{m.moves[i*2+1]?.san??'—'}</b></div>)}</div></div>
 {pending&&<div className="notice"><p>طلب غير مؤكد. لا تُرسل نقلة أخرى حتى التحقق.</p><button disabled={busy||!connected} onClick={()=>void send(pending.action,pending)}>إعادة إرسال نفس الطلب</button></div>}
 {m.phase==='active'&&<div className="actions">{m.offer===other?<div className="notice"><p>عرض خصمك تعادلاً.</p><div className="choices"><button disabled={!playable} onClick={()=>void send({type:'answer',accept:true})}>قبول</button><button disabled={!playable} onClick={()=>void send({type:'answer',accept:false})}>رفض</button></div></div>:<button disabled={!playable||m.turn!==own||m.offer===own} onClick={()=>void send({type:'offer'})}> {m.offer===own?'تم عرض التعادل':'عرض التعادل'}</button>}
 <button disabled={!playable||m.turn!==own} onClick={()=>{setClaimBasis('threefold');setClaimMove('')}}>المطالبة بالتعادل</button><button className="danger" disabled={!playable} onClick={()=>setConfirm({type:'resign'})}>استسلام</button>
 {claimBasis&&<div className="notice"><label>سبب المطالبة<select value={claimBasis} onChange={e=>setClaimBasis(e.target.value as 'threefold'|'fifty')}><option value="threefold">التكرار ثلاث مرات</option><option value="fifty">50 نقلة</option></select></label><label>نقلة مقترحة (اختياري، UCI)<input dir="ltr" value={claimMove} maxLength={5} onChange={e=>setClaimMove(e.target.value)} placeholder="e2e4"/></label><button disabled={!playable} onClick={()=>void send({type:'claim',basis:claimBasis,...(claimMove?{uci:claimMove}:{})})}>تحقق وأرسل</button><button onClick={()=>setClaimBasis(null)}>إلغاء</button></div>}
 </div>}
 {confirm&&<div className="notice" role="alertdialog" aria-label="تأكيد"><p>{confirm.type==='resign'?'هل تؤكد استسلامك؟':'هل تريد إلغاء الدعوة؟'}</p><div className="choices"><button className="danger" disabled={busy||!connected} onClick={()=>void send(confirm)}>تأكيد</button><button onClick={()=>setConfirm(null)}>تراجع</button></div></div>}
 {m.black&&<div className="report"><button className="quiet" onClick={()=>{setReportOpen(!reportOpen);setDetails('')}}>{reportState?'متابعة البلاغ':'الإبلاغ عن مخالفة'}</button>{reportOpen&&(reportState?<><p>الحالة: {describe(reportState.state)}</p>{reportState.resolution&&<p>{reportState.resolution}</p>}{reportState.state==='reviewed'&&!reportState.appeal&&<><textarea aria-label="تفاصيل الاعتراض" value={details} maxLength={600} onChange={e=>setDetails(e.target.value)}/><button disabled={busy||!connected||!details.trim()} onClick={()=>void task(async()=>{await api(token,'/matches/'+m.id+'/appeal',{details});setDetails('');accept((await api<{state:Match}>(token,'/matches/'+m.id)).state)})}>إرسال اعتراض</button></>}</>:<><label>الفئة<select value={category} onChange={e=>setCategory(e.target.value)}><option value="assistance">مساعدة خارجية مشتبه بها</option><option value="collusion">تواطؤ</option><option value="conduct">سلوك غير لائق</option><option value="other">أخرى</option></select></label><textarea aria-label="تفاصيل البلاغ" value={details} maxLength={600} onChange={e=>setDetails(e.target.value)}/><button disabled={busy||!connected||!details.trim()} onClick={()=>void task(async()=>{await api(token,'/matches/'+m.id+'/report',{category,details});setDetails('');accept((await api<{state:Match}>(token,'/matches/'+m.id)).state)})}>إرسال للمراجعة البشرية</button></>)}</div>}
 {canReturn&&<button className="primary" disabled={busy} onClick={()=>void task(async()=>{matchRef.current=null;setSnap(null);await refreshLobby()})}>العودة للساحة</button>}
 <p className="policy">الساعة لا تتوقف عند قطع الاتصال. التوقيت المعروض تقديري؛ الخادم يحكم النتيجة. لا تحليل أو مساعدة محرك. التصنيف تجريبي غير رسمي.</p></aside></div></section>}
 <footer>CHECKMATE ATELIER <span>·</span> بيئة لعب خاصة — نسخة تحقق P09</footer></main>
}
createRoot(document.getElementById('root')!).render(<App/>);
