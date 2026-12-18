import {Chess} from 'chess.js';
import type {Color} from '../../chess-domain/src/rules.ts';
import {canonicalFen,parseUci,readPosition} from '../../chess-domain/src/rules.ts';
import {lesson} from './p06-catalog.ts';
import type {LabLesson,Opening,Exact} from './p06-catalog.ts';
import {achieved,finished,proofKey} from './p06-proof.ts';
import type {Certificate} from './p06-proof.ts';
import proofs from '../data/p06/certificates.json' with {type:'json'};
export const VERSION=1 as const;
const certs=proofs.certificates as unknown as Record<string,Certificate>;
export const certificate=(l:Exact)=>{const c=certs[l.id];if(!c||c.root!==proofKey(l.fen,l.plies)||c.goal!==l.goal||c.side!==l.side)throw Error('proof_missing');return c};
export type Source='learner'|'proof'|'book'|'model'|'engine';
export type Played={uci:string;source:Source};
export type Run={id:string;lessonId:string;variant:0|1;started:number;moves:Played[];hints:number;abandoned:boolean};
export type Book={version:1;revision:number;active:Run|null;history:Run[]};
export type Status='playing'|'success'|'failed'|'abandoned';
export type Criterion={label:string;met:boolean};
export type View={lesson:LabLesson;fen:string;turn:Color;san:string[];status:Status;message:string;ownMoves:number;limit:number;criteria:Criterion[];next:{source:Exclude<Source,'learner'>;uci?:string}|null;winning:string[];offbook:boolean};
const material={p:100,n:320,b:330,r:500,q:900,k:0};
const isPrefix=(a:readonly string[],b:readonly string[])=>a.length<=b.length&&a.every((u,i)=>u===b[i]);
export function openingCriteria(g:Chess,l:Opening,history:readonly Played[]):Criterion[]{
 const initial=new Chess(l.fen),rank=l.side==='w'?'1':'8',pawnRank=l.side==='w'?'4':'5';
 const pieces=g.board().flat().filter(p=>p?.color===l.side);
 // Count currently surviving minors outside an original minor square, not number of moves.
 const minors=pieces.filter(p=>p&&(p.type==='n'||p.type==='b')&&!((initial.get(p.square)?.type===p.type)&&initial.get(p.square)?.color===p.color)).length;
 const center=pieces.some(p=>p?.type==='p'&&['d'+pawnRank,'e'+pawnRank].includes(p.square));
 const ucis=history.filter(m=>m.source==='learner').map(m=>m.uci);
 const castle=ucis.some(u=>u==='e'+rank+'g'+rank||u==='e'+rank+'c'+rank);
 return l.criteria.map(k=>({label:{center:'بيدق في المركز (d أو e)',develop1:'قطعة خفيفة مطوّرة وباقية',develop2:'قطعتان خفيفتان مطوّرتان وباقيتان',castle:'تنفيذ التبييت القانوني',challenge:'منافسة المركز ببيدق d أو الأخذ على d4/e5',slav:'دعم المركز بـ c6'}[k],met:k==='center'?center:k==='develop1'?minors>=1:k==='develop2'?minors>=2:k==='castle'?castle:k==='slav'?ucis.includes('c7c6'):l.id==='O04'?ucis.includes('d7d5'):ucis.some(u=>['d7d6','d7d5','c5d4','e7e5','e7e6'].includes(u))}));
}
const openingCache=new Map<string,string>();
function openingFallback(g:Chess):string{
 const key=g.fen(),cached=openingCache.get(key);if(cached)return cached;
 const side=g.turn(),rank=side==='w'?'1':'8',pr=side==='w'?'4':'5';
 const value=(color:Color)=>g.board().flat().reduce((n,p)=>n+(p?.color===color?material[p.type]:0),0);
 let best:string|undefined,bestScore=-Infinity;
 for(const m of g.moves({verbose:true}).sort((a,b)=>a.lan.localeCompare(b.lan))){
  g.move(m.lan);
  const take=g.moves({verbose:true}).reduce((n,r)=>Math.max(n,r.captured?material[r.captured]-(r.piece==='k'?0:Math.min(material[r.piece],40)):0),0);
  const score=g.isCheckmate()?1e6:g.isStalemate()?-5000:(value(side)-value(g.turn()))*2-take+(m.piece==='n'||m.piece==='b'?m.from[1]===rank?35:0:0)+(m.piece==='p'&&['d'+pr,'e'+pr,'c'+pr].includes(m.to)?28:0)+(m.isKingsideCastle()||m.isQueensideCastle()?45:0)+(m.san.includes('+')?3:0)-(m.piece==='q'&&m.from[1]===rank?18:0);
  g.undo();if(score>bestScore){best=m.lan;bestScore=score}
 }
 if(!best)throw Error('opening_no_reply');if(openingCache.size>=256)openingCache.delete(openingCache.keys().next().value!);openingCache.set(key,best);return best
}
function openingReply(g:Chess,l:Opening,run:Run):{source:'book'|'model';uci:string}{
 const path=run.moves.map(m=>m.uci),ordered=[l.lines[run.variant]!,l.lines[1-run.variant]!];
 for(const branch of ordered)if(isPrefix(path,branch.uci)&&branch.uci[path.length])return {source:'book',uci:branch.uci[path.length]!};
 return {source:'model',uci:openingFallback(g)};
}
export function newRun(lessonId:string,id:string,now:number,variant:0|1=0):Run{
 lesson(lessonId);if(!id||id.length>100||!Number.isFinite(now)||now<0||![0,1].includes(variant))throw Error('invalid_lab_start');
 return {id,lessonId,variant,started:now,moves:[],hints:0,abandoned:false}
}
export const emptyBook=():Book=>({version:VERSION,revision:0,active:null,history:[]});
function validRunShape(r:Run){
 if(!r||typeof r.id!=='string'||!r.id||r.id.length>100||typeof r.lessonId!=='string'||![0,1].includes(r.variant)||!Number.isFinite(r.started)||r.started<0||!Array.isArray(r.moves)||r.moves.length>80||!Number.isSafeInteger(r.hints)||r.hints<0||r.hints>80||typeof r.abandoned!=='boolean')throw Error('invalid_lab_run');
 for(const m of r.moves)if(!m||typeof m.uci!=='string'||!['learner','proof','book','model','engine'].includes(m.source))throw Error('invalid_lab_move');
}
export function inspect(run:Run):View{
 validRunShape(run);const l=lesson(run.lessonId),g=new Chess(canonicalFen(l.fen)),san:string[]=[],path:Played[]=[];
 let status:Status='playing',message='',refutation:string|undefined,ownMoves=0;
 const limit=l.mode==='proof'?Math.ceil(l.plies/2):l.turns;
 const cert=l.mode==='proof'?certificate(l):null;
 function applyState(){
  if(l.mode==='proof'){
   if(achieved(g,l.side,l.goal)){status='success';message=l.goal==='mate'?'تحقق كش مات قانوني.':l.goal==='draw'?'تحقق تعادل مثبت بالمادة أو الردب.':'ترقية آمنة؛ لا أخذ مباشر أو ردب. هذا ليس إثبات فوز المباراة.';return}
   if(finished(g)||path.length>=l.plies){status='failed';message='انتهت الوضعية دون تحقيق الهدف ضمن الحد المحدد.';return}
   if(!cert!.nodes[proofKey(g.fen(),l.plies-path.length)]&&!refutation){status='failed';message='لا يمكن ضمان الهدف ضمن النقلات المتبقية. ليس حكماً على كامل المباراة.'}
  }else if(l.mode==='opening'){
   if(finished(g)){status='failed';message='انتهت المباراة قبل اكتمال تدريب الخطة.'}
   else if(ownMoves>=l.turns){const ok=openingCriteria(g,l,path).every(c=>c.met);status=ok?'success':'failed';message=ok?'تحققت معايير الخطة التعليمية، ولو باختلاف الخط. ليست شهادة أن النقلات الأفضل.':'انتهت النقلات المحددة؛ راجع معايير الخطة التي لم تتحقق.'}
  }else{
   if(g.isCheckmate()){const success=g.turn()!==l.side;status=success?'success':'failed';message=success?'تحقق المات الفعلي ضد المحرك.':'حقق الخصم المات.'}
   else if(finished(g)){status=l.goal==='draw-or-win'?'success':'failed';message='تعادل في المحاكاة (تُعتمد المطالبة بالتكرار/50 نقلة تلقائياً هنا).'}
   else if(ownMoves>=l.turns){status='failed';message='انتهى حد النقلات دون تحقق الهدف؛ لا يعني خسارة الوضعية.'}
  }
 }
 function expected():View['next']{
  if(status!=='playing'||g.turn()===l.side)return null;
  if(l.mode==='proof'){const u=refutation??cert!.nodes[proofKey(g.fen(),l.plies-path.length)]?.reply;if(!u)throw Error('proof_reply_missing');return {source:'proof',uci:u}}
  if(l.mode==='opening')return openingReply(g,l,{...run,moves:path});
  return {source:'engine'};
 }
 applyState();
 for(const m of run.moves){
  if(status!=='playing')throw Error('move_after_finish');
  if(g.turn()===l.side){
   if(m.source!=='learner')throw Error('invalid_lab_actor');ownMoves++;
   if(l.mode==='proof'){
    const node=cert!.nodes[proofKey(g.fen(),l.plies-path.length)];
    if(!node)throw Error('unknown_proof_node');
    if(!node.wins.includes(m.uci))refutation=node.refutations[m.uci];
   }
  }else{
   const e=expected();if(!e||m.source!==e.source||(e.uci!==undefined&&m.uci!==e.uci))throw Error('invalid_lab_reply');
   // The counterexample is played on the board before grading this bounded goal.
  }
  const wasCounter=!!refutation&&m.source==='proof';if(!g.moves({verbose:true}).some(x=>x.lan===m.uci))throw Error('illegal_lab_uci');san.push(g.move(parseUci(m.uci)).san);path.push(m);
  if(wasCounter){refutation=undefined;status='failed';message='رد الخصم هو مثال قانوني يمنع ضمان الهدف ضمن الحد المتبقي.'}
  else applyState();
 }
 if(run.abandoned){if(status!=='playing')throw Error('abandon_finished');status='abandoned';message='تم إنهاء المحاولة دون احتساب نجاح.'}
 return {lesson:l,fen:g.fen(),turn:g.turn(),san,status,message,ownMoves,limit,criteria:l.mode==='opening'?openingCriteria(g,l,path):[],next:expected(),winning:status==='playing'&&g.turn()===l.side&&l.mode==='proof'?(cert!.nodes[proofKey(g.fen(),l.plies-path.length)]?.wins??[]):[],offbook:l.mode==='opening'&&!l.lines.some(b=>isPrefix(path.map(m=>m.uci),b.uci))};
}
export type Event={type:'start';run:Run}|{type:'move';move:Played}|{type:'hint'}|{type:'archive';abandon:boolean};
export function decodeBook(raw:unknown):Book{
 const b=raw as Book;if(!b||b.version!==VERSION||!Number.isSafeInteger(b.revision)||b.revision<0||!Array.isArray(b.history)||b.history.length>500||!(b.active===null||typeof b.active==='object'))throw Error('invalid_lab_book');
 const seen=new Set<string>();for(const r of [...b.history,...(b.active?[b.active]:[])]){if(seen.has(r.id))throw Error('duplicate_lab_run');seen.add(r.id);const v=inspect(r);if(b.history.includes(r)&&v.status==='playing')throw Error('unfinished_lab_history')}
 return b
}
export function change(b:Book,event:Event):Book{
 let active=b.active,history=b.history;
 if(event.type==='start'){if(active)throw Error('active_lab_exists');if(history.some(r=>r.id===event.run.id)||event.run.moves.length||event.run.hints||event.run.abandoned)throw Error('invalid_new_run');active=event.run;inspect(active)}
 else{
  if(!active)throw Error('no_lab_run');const v=inspect(active);
  if(event.type==='move'){if(v.status!=='playing')throw Error('lab_finished');active={...active,moves:[...active.moves,event.move]};inspect(active)}
  else if(event.type==='hint'){if(v.status!=='playing'||v.turn!==v.lesson.side||active.hints>=80)throw Error('hint_not_available');active={...active,hints:active.hints+1}}
  else {if(v.status==='playing'&&!event.abandon)throw Error('lab_in_progress');if(history.length>=500)throw Error('lab_history_full');const archived={...active,abandoned:v.status==='playing'};inspect(archived);history=[...history,archived];active=null}
 }
 return {version:VERSION,revision:b.revision+1,active,history}
}
export function engineSnapshot(run:Run,v=inspect(run)){
 if(v.lesson.mode!=='engine'||v.next?.source!=='engine')throw Error('engine_not_expected');const p=readPosition(v.fen);
 return {gameId:run.id,revision:run.moves.length,fen:p.fen,initialFen:v.lesson.fen,history:run.moves.map(m=>m.uci),legal:p.legal.map(m=>m.uci),turn:p.turn};
}
export const legal=(run:Run)=>readPosition(inspect(run).fen).legal;
