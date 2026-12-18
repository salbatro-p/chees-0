import React,{useEffect,useRef,useState} from 'react';
import {squareAt,readPosition} from '../../../packages/chess-domain/src/rules.ts';
import type {Square,Promotion,Color} from '../../../packages/chess-domain/src/rules.ts';
import {Piece} from './appearance.tsx';
const names={k:'ملك',q:'وزير',r:'رخ',b:'فيل',n:'حصان',p:'بيدق'},colors={w:'الأبيض',b:'الأسود'};
export function ReviewBoard({fen,flipped,enabled=false,busy=false,arrow,onMove,label="رقعة المراجعة",showTargets=true,lastMove}:{fen:string;flipped:boolean;enabled?:boolean;busy?:boolean;arrow?:string|null;onMove?:(uci:string)=>void;label?:string;showTargets?:boolean;lastMove?:string}){
 const p=React.useMemo(()=>readPosition(fen),[fen]);const [from,setFrom]=useState<Square|null>(null),[focus,setFocus]=useState<Square>(flipped?'e7':'e2'),[promo,setPromo]=useState<string[]>([]);
 const ref=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDivElement>(null);
 useEffect(()=>{setFrom(null);setPromo([])},[fen,enabled,flipped]);
 useEffect(()=>{if(promo.length)dialog.current?.querySelector('button')?.focus()},[promo.length]);
 function pick(s:Square){if(!enabled||busy||promo.length)return;const candidates=p.legal.filter(m=>m.from===from&&m.to===s);
  if(candidates.length){if(candidates.some(m=>m.promotion)){setPromo(candidates.map(m=>m.uci));return}onMove?.(candidates[0]!.uci);setFrom(null);return}
  if(p.pieces.some(x=>x.square===s&&x.color===p.turn))setFrom(from===s?null:s);else setFrom(null)
 }
 // Only arrows whose endpoints are an actual legal move at this root are drawn.
 const legalArrow=arrow&&p.legal.some(m=>m.uci===arrow)?arrow:null;
 const point=(s:string)=>{const x=s.charCodeAt(0)-97,y=8-Number(s[1]);return {x:((flipped?7-x:x)+.5)*12.5,y:((flipped?7-y:y)+.5)*12.5}};
 const a=legalArrow?point(legalArrow.slice(0,2)):null,b=legalArrow?point(legalArrow.slice(2,4)):null;
 return <div className="review-board-wrap"><div className="review-turn"><span>{colors[p.turn]} صاحب الدور{p.check?' · كش':''}</span><span>{p.fullmove}</span></div><div className="board-frame"><div className="review-board-area">
 <div ref={ref} className="board" dir="ltr" aria-label={label}>{Array.from({length:64},(_,i)=>{const row=Math.floor(i/8),col=i%8,s=squareAt(row,col,flipped),piece=p.pieces.find(v=>v.square===s),target=showTargets&&enabled&&p.legal.some(m=>m.from===from&&m.to===s);
 return <button type="button" key={s} data-square={s} tabIndex={focus===s?0:-1} aria-pressed={from===s} aria-disabled={!enabled||busy} aria-label={s+' '+(piece?names[piece.type]+' '+colors[piece.color]:'فارغ')} className={'square '+((row+col)%2?'dark':'light')+(from===s?' selected':'')+(target?' target':'')+(lastMove&&(s===lastMove.slice(0,2)||s===lastMove.slice(2,4))?' last':'')} onClick={()=>pick(s)} onKeyDown={e=>{
 if(e.key==='Escape'){setFrom(null);setPromo([]);return}const d:Record<string,[number,number]>={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};const m=d[e.key];if(!m)return;e.preventDefault();const r=row+m[0],c=col+m[1];if(r<0||r>=8||c<0||c>=8)return;const next=squareAt(r,c,flipped);setFocus(next);ref.current?.querySelector<HTMLButtonElement>('[data-square="'+next+'"]')?.focus()
 }}>{col===0&&<span className="rank">{s[1]}</span>}{row===7&&<span className="file">{s[0]}</span>}{piece&&<Piece color={piece.color} kind={piece.type}/>} {piece?.type==='k'&&piece.color===p.turn&&p.check&&<span className="check-emblem" aria-hidden="true">!</span>}</button>})}</div>
 {a&&b&&<div aria-hidden="true" className="review-arrow" data-uci={legalArrow} style={{left:a.x+'%',top:a.y+'%',width:Math.hypot(b.x-a.x,b.y-a.y)+'%',transform:'rotate('+Math.atan2(b.y-a.y,b.x-a.x)+'rad)'}}/>}
 {promo.length>0&&<div role="dialog" aria-label="اختر الترقية" ref={dialog} className="review-promotion" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();setPromo([]);setFrom(null);ref.current?.querySelector<HTMLButtonElement>('[data-square="'+focus+'"]')?.focus()}else if(e.key==='Tab'){const buttons=[...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];if(buttons.length&&(e.shiftKey&&document.activeElement===buttons[0]||!e.shiftKey&&document.activeElement===buttons.at(-1))){e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0])?.focus()}}}}><b>اختر قطعة الترقية</b><div>{promo.map(u=><button key={u} onClick={()=>{onMove?.(u);setPromo([]);setFrom(null)}}><Piece color={p.turn} kind={u[4] as Promotion} extra="promo-piece"/>{names[u[4] as Promotion]}</button>)}</div><button onClick={()=>{setPromo([]);setFrom(null);ref.current?.querySelector<HTMLButtonElement>('[data-square="'+focus+'"]')?.focus()}}>إلغاء</button></div>}
 </div></div></div>
}
