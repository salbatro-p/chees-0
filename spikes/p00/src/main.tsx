import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {Square} from 'chess.js';
import {RulesSpike,squareAt} from './rules-spike.ts';
import type {Promotion} from './rules-spike.ts';
import './style.css';

const glyphs={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
const names={k:'ملك',q:'وزير',r:'رخ',b:'فيل',n:'حصان',p:'بيدق'};
const promoOptions:Promotion[]=['q','r','b','n'];
const themes=['studio','light','contrast'] as const;
type Theme=typeof themes[number];
function App(){
 const [game]=useState(()=>new RulesSpike());
 const [snapshot,setSnapshot]=useState(()=>game.snapshot());
 const [selected,setSelected]=useState<Square|null>(null);
 const [focus,setFocus]=useState<Square>('e2');
 const [flipped,setFlipped]=useState(false);
 const [theme,setTheme]=useState<Theme>('studio');
 const [message,setMessage]=useState('اختر قطعةً للعب، ثم مربعاً قانونياً.');
 const [pending,setPending]=useState<{from:Square;to:Square;revision:number}|null>(null);
 const targets=new Set(snapshot.legalUci.filter(x=>selected&&x.startsWith(selected)).map(x=>x.slice(2,4)));
 const color=snapshot.turn==='w'?'الأبيض':'الأسود';
 function refresh(){setSnapshot(game.snapshot());setSelected(null);setPending(null)}
 function submit(from:Square,to:Square,promotion?:Promotion,revision=snapshot.revision){
   const result=game.submit({from,to,revision,...(promotion?{promotion}:{})});
   if(result.ok){refresh();setFocus(to);setMessage('النقلة القانونية: '+result.san)}
   else if(result.reason==='promotion_required'){setPending({from,to,revision});setMessage('اختر قطعة الترقية.')}
   else{setMessage('النقلة غير متاحة.');if(result.reason==='stale_revision')refresh()}
 }
 function tap(s:Square){
   setFocus(s);if(pending||snapshot.terminal)return;
   const piece=snapshot.pieces.find(x=>x.square===s);
   if(selected&&targets.has(s)){submit(selected,s);return}
   if(piece?.color===snapshot.turn){setSelected(s===selected?null:s);setMessage(s===selected?'أُلغي التحديد.':'تم تحديد '+names[piece.type]+' · '+s)}
   else{setSelected(null);setMessage('اختر قطعة من لون اللاعب صاحب الدور.')}
 }
 function reset(){game.reset();refresh();setFocus('e2');setMessage('بدأت وضعية جديدة.')}
 return <div className="app" data-theme={theme}>
 <header className="top"><div className="brand"><div className="monogram" aria-hidden="true">♞</div><div><strong>CHECKMATE ATELIER</strong><small>الاستوديو الهندسي</small></div></div>
 <div className="header-controls"><label htmlFor="theme">المظهر</label><select id="theme" value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="studio">استوديو</option><option value="light">فاتح</option><option value="contrast">تباين عالٍ</option></select></div></header>
 <main>
 <div className="title"><p className="eyebrow">P00 · نموذج للتحقق الهندسي</p><h1>الرقعة الأولى</h1><p>رقعة تفاعلية ثنائية الأبعاد ونقلات قانونية. لا محرك خصم أو ساعة أو تصنيف في هذا النموذج.</p></div>
 <div className="layout">
 <section className="game" aria-label="الرقعة">
 <div className="player"><div className="avatar" aria-hidden="true">{flipped?'♔':'♚'}</div><div><b>{flipped?'الأبيض':'الأسود'}</b><small>لعب محلي</small></div><span className={snapshot.turn===(flipped?'w':'b')&&!snapshot.terminal?'turn active':'turn'}>{snapshot.turn===(flipped?'w':'b')&&!snapshot.terminal?'الدور الحالي':''}</span></div>
 <div className="board-frame">
 <div className="board" aria-label={flipped?'رقعة من منظور الأسود':'رقعة من منظور الأبيض'} dir="ltr">
 {Array.from({length:64},(_,i)=>{
   const row=Math.floor(i/8),col=i%8,s=squareAt(row,col,flipped);
   const p=snapshot.pieces.find(x=>x.square===s),isTarget=targets.has(s);
   return <button key={s} type="button" data-square={s} tabIndex={focus===s?0:-1} aria-pressed={selected===s} aria-label={s+' '+(p?(names[p.type]+' '+(p.color==='w'?'أبيض':'أسود')):'فارغ')+(isTarget?'، حركة قانونية':'')} className={'square '+((row+col)%2?'dark':'light')+(selected===s?' selected':'')+(isTarget?' target':'')+(isTarget&&p?' capture':'')} onClick={()=>tap(s)} onKeyDown={e=>{
     if(e.key==='Escape'){setSelected(null);setMessage('أُلغي التحديد.');e.preventDefault();return}
     const delta:Record<string,[number,number]>={ArrowRight:[0,1],ArrowLeft:[0,-1],ArrowUp:[-1,0],ArrowDown:[1,0]};
     const d=delta[e.key];if(!d)return;e.preventDefault();const r=row+d[0],c=col+d[1];if(r<0||r>7||c<0||c>7)return;
     const next=squareAt(r,c,flipped);setFocus(next);document.querySelector<HTMLButtonElement>('[data-square="'+next+'"]')?.focus();
   }}>
   {col===0&&<span className="rank" aria-hidden="true">{s[1]}</span>}{row===7&&<span className="file" aria-hidden="true">{s[0]}</span>}
   {p&&<span aria-hidden="true" className={'piece '+(p.color==='w'?'ivory':'ebony')}>{glyphs[p.type]}</span>}
   </button>
 })}
 </div>
 {pending&&<div className="promotion" role="group" aria-label="اختيار الترقية"><b>اختر الترقية</b>{promoOptions.map(x=><button key={x} onClick={()=>submit(pending.from,pending.to,x,pending.revision)}>{names[x]}</button>)}</div>}
 </div>
 <div className="player"><div className="avatar" aria-hidden="true">{flipped?'♚':'♔'}</div><div><b>{flipped?'الأسود':'الأبيض'}</b><small>لعب محلي</small></div><span className={snapshot.turn===(flipped?'b':'w')&&!snapshot.terminal?'turn active':'turn'}>{snapshot.turn===(flipped?'b':'w')&&!snapshot.terminal?'الدور الحالي':''}</span></div>
 </section>
 <aside className="panel">
 <h2>حالة المباراة التجريبية</h2><div data-testid="turn" className="state"><span className="dot"/>{snapshot.terminal?(snapshot.terminal==='checkmate'?'كش مات':'ردب'):'الدور: '+color}{snapshot.check&&!snapshot.terminal?' — كش':''}</div>
 <p className="feedback" role="status">{message}</p>
 <div className="controls"><button onClick={()=>setFlipped(v=>!v)}>اقلب الرقعة</button><button onClick={reset}>وضعية جديدة</button></div>
 <div className="divider"/><h2>سجل النقلات</h2>
 {snapshot.history.length? <ol dir="ltr" className="moves">{Array.from({length:Math.ceil(snapshot.history.length/2)},(_,i)=><li key={i}><span>{i+1}.</span><b>{snapshot.history[i*2]}</b><b>{snapshot.history[i*2+1]??'—'}</b></li>)}</ol>:<p className="muted">ستظهر النقلات هنا بعد اللعب.</p>}
 <div className="divider"/><h2>حدود التجربة</h2><p className="muted">القواعد عبر chess.js؛ التوقيت وسجل التعادل والإدارة الكاملة للمباراة مؤجلة إلى P01. رموز القطع مؤقتة وليست الفن النهائي.</p>
 </aside>
 </div><footer>CHECKMATE ATELIER · P00 / نموذج هندسي وليست نسخة إنتاج</footer>
 </main>
 </div>
}
const root=document.getElementById('root');if(!root)throw new Error('root_missing');createRoot(root).render(<App/>);
