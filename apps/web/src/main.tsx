import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createGame,availableClaims} from '../../../packages/chess-domain/src/game.ts';
import type {Game,Score} from '../../../packages/chess-domain/src/game.ts';
import {INITIAL_FEN,parseUci,squareAt,opposite} from '../../../packages/chess-domain/src/rules.ts';
import type {Color,Promotion,Square} from '../../../packages/chess-domain/src/rules.ts';
import {encode} from '../../../packages/chess-domain/src/record.ts';
import {importPgn,exportPgn} from '../../../packages/chess-domain/src/pgn.ts';
import {IndexedGameStore} from './idb.ts';
import {GameController} from './controller.ts';
import type {DraftCommand} from './controller.ts';
import './style.css';
const glyphs={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const names={k:'ملك',q:'وزير',r:'رخ',b:'فيل',n:'حصان',p:'بيدق'};
const themes=['studio','light','contrast'] as const;
type Theme=typeof themes[number];
const colors={w:'الأبيض',b:'الأسود'};
const reasons:Record<string,string>={checkmate:'كش مات',stalemate:'ردب',dead_material:'موقف ميت مثبت بالمادة',dead_proven:'استحالة المات مثبتة بالنقلات الإجبارية',fivefold:'التكرار الخامس',seventy_five:'75 نقلة لكل طرف',threefold_claim:'مطالبة صحيحة بالتكرار الثالث',fifty_move_claim:'مطالبة صحيحة بقاعدة 50 نقلة',agreement:'تعادل بالاتفاق',resignation:'استسلام',flag:'انتهاء الوقت',flag_impossible:'انتهاء الوقت والمات مستحيل',resignation_impossible:'استسلام والمات مستحيل',imported_result:'نتيجة مسجلة في PGN',local_settlement:'تسوية محلية يدوية'};
const rejects:Record<string,string>={stale_revision:'تغيرت الوضعية. أعد الاختيار.',duplicate_request:'تم استقبال هذا الطلب سابقاً.',illegal_move:'نقلة غير قانونية.',promotion_required:'اختر قطعة الترقية.',invalid_claim:'لا تتحقق شروط المطالبة بالتعادل.',paused:'شغّل الساعة أولاً.',wrong_turn:'ليس دور هذه القطعة.',terminal:'انتهت المباراة.',no_offer:'لا يوجد عرض تعادل.',not_due:'لم ينته الوقت.',invalid_witness:'لم يثبت التسلسل كش مات قانونياً.'};
const presets={'untimed':{initialMs:null,incrementMs:0},'3+2':{initialMs:180000,incrementMs:2000},'5+3':{initialMs:300000,incrementMs:3000},'10+5':{initialMs:600000,incrementMs:5000},'15+10':{initialMs:900000,incrementMs:10000}} as const;
const store=new IndexedGameStore();
const uuid=()=>crypto.randomUUID();
function format(ms:number|null){if(ms===null)return '—';const seconds=Math.ceil(ms/1000);return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
function download(name:string,data:string,type:string){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function App(){
 const [controller,setController]=useState<GameController|null>(null),[game,setGame]=useState<Game|null>(null);
 const [theme,setTheme]=useState<Theme>('studio'),[flipped,setFlipped]=useState(false),[selected,setSelected]=useState<Square|null>(null),[focus,setFocus]=useState<Square>('e2');
 const [clock,setClock]=useState<{w:number|null;b:number|null}>({w:null,b:null}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[storageFailure,setStorageFailure]=useState(false);
 const [promotion,setPromotion]=useState<{from:Square;to:Square;revision:number}|null>(null),[dialog,setDialog]=useState<'new'|'pgn'|'claim'|'proof'|null>(null);
 const [preset,setPreset]=useState<keyof typeof presets>('untimed'),[fen,setFen]=useState(''),[pgn,setPgn]=useState(''),[claimBasis,setClaimBasis]=useState<'threefold'|'fifty'>('threefold'),[claimMove,setClaimMove]=useState(''),[witness,setWitness]=useState('');
 const modalRef=useRef<HTMLDialogElement|null>(null),promoRef=useRef<HTMLDialogElement|null>(null);
 async function initialize(){
  setError('');setStorageFailure(false);
  try{
   let g=await store.load();
   if(!g){g=createGame(uuid());await store.commit(null,g)}
   const c=new GameController(g,store,()=>performance.now(),uuid);
   if(g.status==='running'&&g.initial.clock.initialMs!==null){const r=await c.act({type:'recover_pause'});if(!r.ok)throw new Error(r.reason);g=c.game;setMessage('استُعيدت المباراة والساعة موقوفة عند آخر حدث محفوظ.')}
   setController(c);setGame(g);setClock(c.clock());
  }catch(e){setStorageFailure(true);setError('تعذر قراءة الحفظ المحلي: '+String(e instanceof Error?e.message:e))}
 }
 useEffect(()=>{void initialize()},[]);
 async function run(draft:DraftCommand,revision?:number){
  if(!controller||controller.busy)return;
  setBusy(true);setError('');
  try{
   const r=await controller.act(draft,revision??controller.game.revision);
   if(!r.ok){if(r.reason!=='not_due')setMessage(rejects[r.reason]??r.reason);return}
   setGame(r.game);setClock(controller.clock());setSelected(null);setPromotion(null);setDialog(null);setStorageFailure(false);
   setMessage(r.game.status==='ended'?'انتهت المباراة.':draft.type==='move'&&r.game.moves.length?'النقلة: '+r.game.moves.at(-1)!.san:'تم حفظ الحالة.');
  }catch(e){setStorageFailure(true);setError('لم يُحفظ التغيير. أعد المحاولة أو استعد نسخة المباراة: '+(e instanceof Error?e.message:String(e)))}
  finally{setBusy(false)}
 }
 useEffect(()=>{
  if(!controller)return;
  const tick=()=>{const c=controller.clock();
   setClock(old=>format(old.w)===format(c.w)&&format(old.b)===format(c.b)&&((old.w??Infinity)<20000)===((c.w??Infinity)<20000)&&((old.b??Infinity)<20000)===((c.b??Infinity)<20000)?old:c);
   const g=controller.game;
   if(g.status==='running'&&c[g.position.turn]===0&&!controller.busy&&!storageFailure)void run({type:'tick'});
  };
  tick();if(controller.game.status!=='running'||controller.game.initial.clock.initialMs===null)return;const timer=setInterval(tick,100);return ()=>clearInterval(timer);
 },[controller,game?.revision,storageFailure]);
 useEffect(()=>{if(dialog&&modalRef.current&&!modalRef.current.open)modalRef.current.showModal();if(!dialog&&modalRef.current?.open)modalRef.current.close()},[dialog]);
 useEffect(()=>{if(promotion&&promoRef.current&&!promoRef.current.open){promoRef.current.showModal();promoRef.current.querySelector<HTMLButtonElement>('button')?.focus()}if(!promotion&&promoRef.current?.open)promoRef.current.close()},[promotion]);
 async function replace(next:Game){
  if(!controller||controller.busy)return;
  setBusy(true);setError('');
  try{await controller.replace(next);setGame(next);setClock(controller.clock());setDialog(null);setSelected(null);setPromotion(null);setMessage('تم حفظ المباراة الجديدة.');setStorageFailure(false)}
  catch(e){setStorageFailure(true);setError('لم يتم استبدال المباراة: '+(e instanceof Error?e.message:String(e)))}
  finally{setBusy(false)}
 }
 function newGame(){try{void replace(createGame(uuid(),fen.trim()||INITIAL_FEN,presets[preset]))}catch(e){setError('FEN غير صالح: '+(e instanceof Error?e.message:String(e)))}}
 function loadPgn(){try{void replace(importPgn(uuid(),pgn))}catch(e){setError('تعذر استيراد PGN: '+(e instanceof Error?e.message:String(e)))}}
 function choose(s:Square){
  setFocus(s);
  if(!game||busy||game.status!=='running'||promotion)return;
  const own=game.position.pieces.find(p=>p.square===s);
  const targets=game.position.legal.filter(m=>m.from===selected&&m.to===s);
  if(selected&&targets.length){
   if(targets.some(x=>x.promotion)){setPromotion({from:selected,to:s,revision:game.revision});return}
   void run({type:'move',actor:game.position.turn,intent:{from:selected,to:s}},game.revision);return;
  }
  if(own?.color===game.position.turn){setSelected(s===selected?null:s);return}
  setSelected(null);
 }
 if(!game)return <main className="loading" dir="rtl"><h1>CHECKMATE ATELIER</h1><p>{error||'جارٍ استعادة المباراة المحفوظة…'}</p>{storageFailure&&<><button onClick={()=>void initialize()}>إعادة المحاولة</button><button onClick={async()=>{if(confirm('حذف الحفظ المحلي غير القابل للقراءة؟')){await store.discardCorrupt();await initialize()}}}>حذف الحفظ التالف</button></>}</main>;
 const turn=game.position.turn,claims=availableClaims(game);
 const last=game.moves.at(-1)?.uci,targets=new Set(game.position.legal.filter(m=>m.from===selected).map(m=>m.to));
 const isLive=game.status==='running',canInteract=isLive&&!busy;
 const status=game.status==='ended'?(game.result?.score==='1/2-1/2'?'تعادل':game.result?.score==='1-0'?'فوز الأبيض':'فوز الأسود'):game.status==='adjudication'?'يتطلب تحكيماً محلياً':game.status==='paused'?'الساعة متوقفة':'دور '+colors[turn]+(game.position.check?' — كش':'');
 const player=(color:Color)=><div className={'player '+(turn===color&&isLive?'live':'')}><span className="avatar" aria-hidden="true">{color==='w'?'♔':'♚'}</span><div><b>{colors[color]}</b><small>{turn===color&&isLive?'الدور الحالي':'لعب محلي'}</small></div><div data-testid={'clock-'+color} className={'clock '+(clock[color]!==null&&clock[color]!<20000?'low':'')} dir="ltr">{format(clock[color])}</div></div>;
 return <div className="app" data-theme={theme}><header className="top"><div className="brand"><span className="monogram" aria-hidden="true">♞</span><div><strong>CHECKMATE ATELIER</strong><small>ساحة اللعب</small></div></div><div className="header-actions"><select aria-label="المظهر" value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="studio">استوديو</option><option value="light">فاتح</option><option value="contrast">تباين عالٍ</option></select><button onClick={()=>{setFen('');setDialog('new');setError('')}}>مباراة جديدة</button></div></header>
 <main><div className="title"><div><p className="eyebrow">اللعب المحلي</p><h1>مباراة الشطرنج</h1></div><span className="saved" role="status">{busy?'جارٍ الحفظ…':storageFailure?'تعذر الحفظ':'محفوظ محلياً'}</span></div>
 <div className="layout"><section className="game" aria-label="المباراة">
 {player(flipped?'w':'b')}
 <div className="board-frame"><div className="board" aria-label={flipped?'رقعة من منظور الأسود':'رقعة من منظور الأبيض'} dir="ltr">
 {Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),col=i%8,s=squareAt(row,col,flipped),p=game.position.pieces.find(v=>v.square===s),target=targets.has(s),checked=p?.type==='k'&&p.color===turn&&game.position.check;
 return <button key={s} type="button" data-square={s} tabIndex={focus===s?0:-1} aria-pressed={selected===s} aria-label={s+' '+(p?names[p.type]+' '+colors[p.color]:'فارغ')+(target?'، حركة قانونية':'')+(checked?'، كش':'')} className={'square '+((row+col)%2?'dark':'light')+(selected===s?' selected':'')+(target?' target':'')+(target&&p?' capture':'')+(last&&(last.slice(0,2)===s||last.slice(2,4)===s)?' last':'')+(checked?' checked':'')} onClick={()=>choose(s)} onKeyDown={e=>{
 if(e.key==='Escape'){setSelected(null);e.preventDefault();return}
 const delta:Record<string,[number,number]>={ArrowRight:[0,1],ArrowLeft:[0,-1],ArrowUp:[-1,0],ArrowDown:[1,0]},d=delta[e.key];if(!d)return;e.preventDefault();const r=row+d[0],c=col+d[1];if(r<0||r>7||c<0||c>7)return;const next=squareAt(r,c,flipped);setFocus(next);document.querySelector<HTMLButtonElement>('[data-square="'+next+'"]')?.focus()
 }}>
 {col===0&&<span className="rank" aria-hidden="true">{s[1]}</span>}{row===7&&<span className="file" aria-hidden="true">{s[0]}</span>}{p&&<span className={'piece '+(p.color==='w'?'ivory':'ebony')} aria-hidden="true">{glyphs[p.type]}</span>}</button>})}
 </div></div>{player(flipped?'b':'w')}
 <div className="board-controls"><button onClick={()=>setFlipped(v=>!v)}>اقلب الرقعة</button>{game.initial.clock.initialMs!==null&&game.status!=='ended'&&game.status!=='adjudication'&&<button className={game.status==='paused'?'primary':''} disabled={busy} onClick={()=>void run({type:game.status==='paused'?'resume':'pause'})}>{game.status==='paused'?'ابدأ / استأنف':'إيقاف مؤقت'}</button>}</div></section>
 <aside className="panel"><div className="state" data-testid="status"><span className={'dot '+(game.status==='ended'?'end':'')}/><div><strong>{status}</strong>{game.result&&<small>{reasons[game.result.reason]} · {game.result.score}</small>}</div></div>
 <p className="feedback" role="status">{message||'اختر قطعة ثم مربعاً قانونياً.'}</p>
 {game.status==='adjudication'&&<div className="warning"><b>لا توجد نتيجة مؤكدة.</b><p>لم يثبت المحلل المحدود إمكانية المات. يمكن إدخال تسلسل مثبت أو تسجيل تسوية محلية صريحة؛ لا تُحسب نتيجة تنافسية.</p><button onClick={()=>setDialog('proof')}>إثبات أو تسوية</button></div>}
 {game.offer&&isLive&&<div className="warning">عرض تعادل من {colors[game.offer]}<div className="actions"><button disabled={busy} onClick={()=>void run({type:'answer',actor:opposite(game.offer!),accept:true})}>قبول من الخصم</button><button disabled={busy} onClick={()=>void run({type:'answer',actor:opposite(game.offer!),accept:false})}>رفض</button></div></div>}
 <div className="actions"><button disabled={!canInteract||!!game.offer} onClick={()=>void run({type:'offer',actor:turn})}>عرض التعادل</button><button disabled={!canInteract} onClick={()=>{setClaimMove('');setDialog('claim')}}>مطالبة بالتعادل</button><button disabled={!canInteract} onClick={()=>{if(confirm('تأكيد استسلام '+colors[turn]+'؟'))void run({type:'resign',actor:turn})}}>استسلام</button></div>
 {(claims.threefold||claims.fifty)&&isLive&&<p className="claim-info">مطالبة متاحة: {claims.threefold?'التكرار الثالث ':''}{claims.fifty?'50 نقلة':''}</p>}
 <div className="divider"/><h2>النقلات <small>{game.moves.length}</small></h2><div className="moves" dir="ltr">{game.moves.length?game.moves.map((m,i)=><div key={i} className={'move '+(i===game.moves.length-1?'recent':'')}><span>{m.fullmove}{m.color==='w'?'.':'...'}</span><b>{m.san}</b><small>{format(m.color==='w'?m.whiteMs:m.blackMs)}</small></div>):<p className="muted" dir="rtl">لا توجد نقلات بعد.</p>}</div>
 <div className="divider"/><h2>ملفات المباراة</h2><div className="actions"><button onClick={()=>{setPgn('');setDialog('pgn');setError('')}}>استيراد PGN</button><button onClick={()=>download('atelier-game.pgn',exportPgn(game),'application/x-chess-pgn')}>تصدير PGN</button><button onClick={()=>download('atelier-game.json',JSON.stringify(encode(game),null,2),'application/json')}>نسخة JSON</button></div><details><summary>الوضعية FEN</summary><textarea aria-label="FEN الحالي" readOnly dir="ltr" rows={2} value={game.position.fen}/></details>
 {error&&<div className="warning" role="alert">{error}{storageFailure&&<button onClick={()=>void initialize()}>استعادة المحفوظ</button>}</div>}
 <p className="muted small">الحفظ بعد كل حدث ناجح. عند إعادة التحميل، تعود الساعة المؤقتة إلى آخر حدث محفوظ وهي متوقفة. مباراة محلية غير مصنفة.</p></aside></div>
 <footer>CHECKMATE ATELIER · P01 · قواعد اللعب المحلي. فن القطع مؤقت؛ لا خصم آلي بعد.</footer></main>
 <dialog ref={promoRef} onCancel={e=>{e.preventDefault();setPromotion(null)}}><h2>اختر قطعة الترقية</h2><p>الساعة مستمرة حتى تثبيت النقلة.</p><div className="promotion-options">{(['q','r','b','n'] as Promotion[]).map(p=><button key={p} disabled={busy} aria-label={names[p]} onClick={()=>promotion&&void run({type:'move',actor:turn,intent:{from:promotion.from,to:promotion.to,promotion:p}},promotion.revision)}><span className="promo-piece">{glyphs[p]}</span>{names[p]}</button>)}</div><button onClick={()=>setPromotion(null)}>إلغاء</button></dialog>
 <dialog ref={modalRef} onCancel={e=>{e.preventDefault();setDialog(null)}}>
 {dialog==='new'&&<><h2>مباراة جديدة</h2><p>ستستبدل المباراة المحلية الحالية. صدّرها قبل المتابعة للاحتفاظ بها.</p><label>نظام الوقت<select aria-label="نظام الوقت" value={preset} onChange={e=>setPreset(e.target.value as keyof typeof presets)}>{Object.keys(presets).map(k=><option key={k} value={k}>{k==='untimed'?'بدون ساعة':k}</option>)}</select></label><label>FEN اختياري<textarea rows={2} dir="ltr" aria-label="FEN البداية" value={fen} onChange={e=>setFen(e.target.value)} placeholder="Start position"/></label><button className="primary" disabled={busy} onClick={newGame}>إنشاء المباراة</button></>}
 {dialog==='pgn'&&<><h2>استيراد PGN</h2><p>مسار رئيسي واحد فقط؛ يُرفض الملف غير الصالح أو المتفرع بوضوح. ستستبدل المباراة الحالية.</p><textarea aria-label="نص PGN" rows={7} dir="ltr" value={pgn} onChange={e=>setPgn(e.target.value)} maxLength={100000}/> <button className="primary" disabled={busy} onClick={loadPgn}>استيراد واستبدال</button></>}
 {dialog==='claim'&&<><h2>مطالبة بالتعادل</h2><label>القاعدة<select aria-label="قاعدة المطالبة" value={claimBasis} onChange={e=>setClaimBasis(e.target.value as 'threefold'|'fifty')}><option value="threefold">التكرار الثالث</option><option value="fifty">50 نقلة</option></select></label><label>نقلة مقصودة اختيارية (UCI)<input dir="ltr" aria-label="النقلة المقصودة" value={claimMove} onChange={e=>setClaimMove(e.target.value)} placeholder="f6g8"/></label><button className="primary" disabled={busy} onClick={()=>{try{void run({type:'claim',actor:turn,basis:claimBasis,...(claimMove.trim()?{prospective:parseUci(claimMove.trim())}:{})})}catch{setError('ترميز UCI غير صالح.')}}}>تأكيد المطالبة</button></>}
 {dialog==='proof'&&<><h2>تحكيم محلي</h2><p>النتيجة غير محسومة. أثبت المات بتسلسل قانوني أو سجّل نتيجة يدوية متفقاً عليها.</p><label>تسلسل UCI<textarea dir="ltr" aria-label="تسلسل المات" value={witness} onChange={e=>setWitness(e.target.value)}/></label><button disabled={busy} onClick={()=>void run({type:'prove',witness:witness.trim().split(/\s+/)})}>تحقق من التسلسل</button><div className="actions">{(['1-0','0-1','1/2-1/2'] as Score[]).map(score=><button key={score} disabled={busy} onClick={()=>{if(confirm('تسجيل نتيجة محلية متفق عليها '+score+'؟'))void run({type:'settle',score})}}>{score}</button>)}</div></>}
 {error&&<p className="warning" role="alert">{error}</p>}{message&&dialog==='claim'&&<p role="status">{message}</p>}
 <button className="cancel" onClick={()=>{setDialog(null);setError('')}}>إلغاء</button></dialog></div>
}
const root=document.getElementById('root');if(!root)throw new Error('root');createRoot(root).render(<App/>);
