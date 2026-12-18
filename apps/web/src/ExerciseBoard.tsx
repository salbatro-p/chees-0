import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {Item} from '../../../packages/chess-learn/src/content-types.ts';
import type {Attempt} from '../../../packages/chess-learn/src/state.ts';
import type {Answer} from '../../../packages/chess-learn/src/objectives.ts';
import {readPosition,squareAt} from '../../../packages/chess-domain/src/rules.ts';
import type {Square,Promotion} from '../../../packages/chess-domain/src/rules.ts';
import {Piece} from './appearance.tsx';
const names={k:'ملك',q:'وزير',r:'رخ',b:'فيل',n:'حصان',p:'بيدق'};
const colorNames={w:'الأبيض',b:'الأسود'};
export function ExerciseBoard({item:i,enabled,blocked,feedback,onAnswer,hideCheck=false}:{item:Item;enabled:boolean;blocked:boolean;feedback?:Attempt|undefined;onAnswer:(a:Answer)=>Promise<void>;hideCheck?:boolean}){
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
 return <><div className="learn-rail"><span>الدور: <b>{colorNames[p.turn]}</b></span><span>{!hideCheck&&p.check?'الملك تحت الكش':''}</span></div>
 <div className="board-frame"><div className="board" ref={boardRef} dir="ltr" aria-label="رقعة التدريب">
 {Array.from({length:64},(_,k)=>{
  const row=Math.floor(k/8),col=k%8,s=squareAt(row,col,flip),piece=p.pieces.find(x=>x.square===s);
  const cls='square '+((row+col)%2?'dark':'light')+(selected===s&&enabled?' selected':'')+(proofMove&&(s===proofMove.slice(0,2)||s===proofMove.slice(2,4))?' solution-square':'');
  const children=<>{col===0&&<span className="rank" aria-hidden="true">{s[1]}</span>}{row===7&&<span className="file" aria-hidden="true">{s[0]}</span>}{piece&&<Piece color={piece.color} kind={piece.type}/>} {piece?.type==='k'&&piece.color===p.turn&&p.check&&!hideCheck&&<span className="check-emblem" aria-hidden="true">!</span>}</>;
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
