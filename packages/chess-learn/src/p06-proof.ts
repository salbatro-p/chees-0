/** Finite adversarial certificate: all legal defender replies; existential learner moves.
 * Only composed, bounded positions, not a tablebase or centipawn estimate. */
import {Chess} from 'chess.js';
import type {Color} from '../../chess-domain/src/rules.ts';
export type ProofGoal='mate'|'secure-promotion'|'draw';
export type ProofNode={wins:string[];replies:string[];reply?:string;refutations:Record<string,string>;distance:number};
export type Certificate={root:string;nodes:Record<string,ProofNode>;visited:number;goal:ProofGoal;side:Color;plies:number};
export const proofKey=(fen:string,left:number)=>fen+'|'+left;
export function achieved(g:Chess,side:Color,goal:ProofGoal):boolean{
 if(goal==='mate')return g.isCheckmate()&&g.turn()!==side;
 if(goal==='draw')return g.isStalemate()||g.isInsufficientMaterial();
 if(g.isCheckmate())return g.turn()!==side&&g.board().flat().some(p=>p?.color===side&&(p.type==='q'||p.type==='r'));
 if(g.isStalemate()||g.isInsufficientMaterial()||g.turn()===side)return false;
 const pieces=g.board().flat().filter(p=>p?.color===side&&(p.type==='q'||p.type==='r'));
 return pieces.some(p=>p&&!g.moves({verbose:true}).some(m=>m.to===p.square&&m.captured));
}
export function finished(g:Chess){return g.isCheckmate()||g.isStalemate()||g.isInsufficientMaterial()||g.isThreefoldRepetition()||g.isDrawByFiftyMoves()}
export function buildCertificate(fen:string,side:Color,goal:ProofGoal,plies:number,cap=150000):Certificate{
 const g=new Chess(fen),cache=new Map<string,number>(),nodes:Record<string,ProofNode>={};let visited=0;
 // Proof positions start below counter limits; at most five plies, so no repetition/50-move draw possible.
 if(plies<1||plies>5||Number(fen.split(' ')[4])>90)throw Error('proof_scope');
 const moves=()=>g.moves({verbose:true}).sort((a,b)=>Number(b.san.endsWith('#'))-Number(a.san.endsWith('#'))||Number(!!b.promotion)-Number(!!a.promotion)||Number(!!b.captured)-Number(!!a.captured)||a.lan.localeCompare(b.lan));
 const withMove=<T>(uci:string,fn:()=>T):T=>{g.move(uci);try{return fn()}finally{g.undo()}};
 function value(left:number):number{
  if(achieved(g,side,goal))return 0;
  if(left===0||finished(g))return -1;
  const key=proofKey(g.fen(),left),known=cache.get(key);if(known!==undefined)return known;
  if(++visited>cap)throw Error('proof_budget');
  const own=g.turn()===side;let best=own?Infinity:0;
  for(const m of moves()){
   const v=withMove(m.lan,()=>value(left-1));
   if(own&&v>=0){best=Math.min(best,v+1);if(best===1)break}
   if(!own){if(v<0){best=-1;break}best=Math.max(best,v+1)}
  }
  const score=best===Infinity?-1:best;cache.set(key,score);return score;
 }
 function compile(left:number){
  if(achieved(g,side,goal))return;
  const key=proofKey(g.fen(),left);if(nodes[key])return;
  const v=value(left);if(v<0)throw Error('unproved_node');
  const own=g.turn()===side,legal=moves(),wins:string[]=[],replies:string[]=[],refutations:Record<string,string>={};
  let reply:string|undefined,delay=-1;
  for(const m of legal){
   const d=withMove(m.lan,()=>value(left-1));
   if(d>=0){if(own)wins.push(m.lan);else{replies.push(m.lan);if(d>delay){delay=d;reply=m.lan}}}
   else if(own&&left>=2){
    withMove(m.lan,()=>{if(finished(g))return;const bad=moves().find(r=>withMove(r.lan,()=>value(left-2))<0);if(bad)refutations[m.lan]=bad.lan});
   }
  }
  if(!own&&replies.length!==legal.length)throw Error('incomplete_defender');
  nodes[key]={wins:wins.sort(),replies:replies.sort(),...(reply?{reply}:{}),refutations,distance:v};
  for(const u of own?wins:replies)withMove(u,()=>compile(left-1));
 }
 const root=proofKey(g.fen(),plies);if(value(plies)<0)throw Error('not_forced');compile(plies);
 return {root,nodes,visited,goal,side,plies};
}
