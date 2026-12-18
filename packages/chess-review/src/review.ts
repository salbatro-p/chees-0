import {applyLegalMove,parseUci,readPosition,canonicalFen,replayLine} from '../../chess-domain/src/rules.ts';
import type {Color,Position} from '../../chess-domain/src/rules.ts';
import {encode,checksum} from '../../chess-domain/src/record.ts';
import type {Game} from '../../chess-domain/src/game.ts';
import {ENGINE_ID} from '../../chess-ai/src/types.ts';
import type {Snapshot,SearchResult,PV,Score} from '../../chess-ai/src/types.ts';
import type {SearchOptions} from '../../chess-ai/src/session.ts';
export type Searcher={search(s:Snapshot,o:SearchOptions):Promise<SearchResult>};
export const PREVIEW_NODES=3000,REFINE_NODES=24000,MAX_BATCH=120;
export type ReviewPly=Readonly<{ply:number;fullmove:number;side:Color;played:string;san:string;before:Snapshot;afterFen:string}>;
export type ReviewSource=Readonly<{id:string;fingerprint:string;result:string;plies:readonly ReviewPly[]}>;
export function reviewSource(g:Game):ReviewSource{
 if(g.status!=='ended'||!g.result||!g.moves.length)throw Error('finished_game_required');
 let p=readPosition(canonicalFen(g.initial.fen));const history:string[]=[],plies:ReviewPly[]=[];
 for(const [idx,m] of g.moves.entries()){
  const before={gameId:g.initial.id,revision:idx,fen:p.fen,initialFen:g.initial.fen,history:[...history],legal:p.legal.map(v=>v.uci),turn:p.turn};
  const a=applyLegalMove(p.fen,parseUci(m.uci));
  if(!a.ok||a.position.fen!==m.fen||a.move.san!==m.san||p.turn!==m.color||p.fullmove!==m.fullmove)throw Error('invalid_review_history');
  plies.push({ply:idx,fullmove:p.fullmove,side:p.turn,played:m.uci,san:m.san,before,afterFen:a.position.fen});history.push(m.uci);p=a.position;
 }
 if(p.fen!==g.position.fen)throw Error('review_final_mismatch');
 return {id:g.initial.id,fingerprint:checksum(encode(g).payload),result:g.result.score,plies};
}
export type Goal='mate_one'|'avoid_mate_one';
export type Proof=Readonly<{goal:Goal;answers:readonly string[];refutation:readonly string[];skill:'F07'|'C01'}>;
const mates=(p:Position)=>p.legal.filter(m=>m.san.endsWith('#')).map(m=>m.uci);
export function goalAnswers(fen:string,goal:Goal):string[]{
 const p=readPosition(canonicalFen(fen));
 if(goal==='mate_one')return mates(p).sort();
 return p.legal.filter(m=>{const r=applyLegalMove(p.fen,parseUci(m.uci));return r.ok&&!mates(r.position).length}).map(m=>m.uci).sort();
}
// Exact board-level motifs only. For an actual chronologically ended draw/resignation,
// the refutation is a hypothetical legal board reply, not a statement it was played.
export function exactProof(ply:ReviewPly):Proof|null{
 const p=readPosition(ply.before.fen),m=p.legal.find(m=>m.uci===ply.played);if(!m)throw Error('invalid_played');
 const win=goalAnswers(p.fen,'mate_one');
 if(win.length&&!win.includes(ply.played))return {goal:'mate_one',answers:win,refutation:[],skill:'F07'};
 const refs=mates(readPosition(ply.afterFen));
 if(refs.length){const safe=goalAnswers(p.fen,'avoid_mate_one');if(safe.length)return {goal:'avoid_mate_one',answers:safe,refutation:refs.sort(),skill:'C01'}}
 return null;
}
export type Grade='close'|'loss'|'mate_change'|'uncertain';
export function moverScore(s:Score,root:Color,mover:Color):Score{
 return root===mover?{...s}:{kind:s.kind,value:-s.value,bound:s.bound==='lower'?'upper':s.bound==='upper'?'lower':'exact'};
}
export function compare(best:Score,played:Score):{grade:Grade;gap:number|null}{
 if(best.bound!=='exact'||played.bound!=='exact')return {grade:'uncertain',gap:null};
 if(best.kind==='cp'&&played.kind==='cp'){
  const gap=best.value-played.value;return {grade:gap>=100?'loss':Math.abs(gap)<=50?'close':'uncertain',gap};
 }
 if(best.kind==='mate'&&played.kind==='mate'&&Math.sign(best.value)===Math.sign(played.value))return {grade:'close',gap:null};
 if((best.kind==='mate'&&best.value>0)||(played.kind==='mate'&&played.value<0))return {grade:'mate_change',gap:null};
 return {grade:'uncertain',gap:null};
}
export type Analysis=Readonly<{engine:typeof ENGINE_ID;ply:number;fen:string;side:Color;nodes:number;best:PV|null;played:PV|null;lines:readonly PV[];grade:Grade;gap:number|null;proof:Proof|null}>;
function validated(r:SearchResult,s:Snapshot,root?:string):PV[]{
 if(r.engine!==ENGINE_ID||JSON.stringify(r.snapshot)!==JSON.stringify(s)||!r.bestmove||!s.legal.includes(r.bestmove)||(root&&r.bestmove!==root))throw Error('stale_or_invalid_search');
 const seen=new Set<string>();
 return r.lines.flatMap(l=>{
  if(!l.uci.length||seen.has(l.uci[0]!)||(root&&l.uci[0]!==root))return [];
  try{const san=replayLine(s.fen,l.uci);if(san.join(' ')!==l.san.join(' '))return [];seen.add(l.uci[0]!);return [{...l,san}]}catch{return []}
 });
}
function primary(r:SearchResult,lines:PV[]):PV|null{return lines.find(l=>l.rank===1&&l.uci[0]===r.bestmove)??null}
export async function analyzePly(s:Searcher,p:ReviewPly,nodes:number,multiPV:number,signal?:AbortSignal):Promise<Analysis>{
 signal?.throwIfAborted();const opts={nodes,multiPV,...(signal?{signal}:{})};
 const search=await s.search(p.before,opts);signal?.throwIfAborted();
 const lines=validated(search,p.before),best=primary(search,lines);
 let played=lines.find(l=>l.uci[0]===p.played)??null;
 if(!played){const r=await s.search(p.before,{...opts,multiPV:1,rootMoves:[p.played]});signal?.throwIfAborted();played=primary(r,validated(r,p.before,p.played))}
 // Both scores are from exactly the same pre-move root/mover, avoiding POV
 // flips and loss of history. A forced played root is a bounded counterfactual.
 const c=best&&played?compare(best.score,played.score):{grade:'uncertain' as const,gap:null};
 return {engine:ENGINE_ID,ply:p.ply,fen:p.before.fen,side:p.side,nodes,best,played,lines,...c,proof:exactProof(p)};
}
export async function assessAlternative(s:Searcher,p:ReviewPly,a:Analysis,uci:string,signal?:AbortSignal):Promise<{line:PV|null;grade:Grade;gap:number|null}>{
 if(a.fen!==p.before.fen||a.ply!==p.ply||a.nodes!==REFINE_NODES||!p.before.legal.includes(uci))throw Error('invalid_alternative');
 signal?.throwIfAborted();
 const stored=a.lines.find(l=>l.uci[0]===uci)??(a.played?.uci[0]===uci?a.played:null);
 let line=stored;
 if(!line){const r=await s.search(p.before,{nodes:REFINE_NODES,multiPV:1,rootMoves:[uci],...(signal?{signal}:{})});signal?.throwIfAborted();line=primary(r,validated(r,p.before,uci))}
 return {line,...(a.best&&line?compare(a.best.score,line.score):{grade:'uncertain' as const,gap:null})};
}
export function stableConcern(preview:Analysis,refined:Analysis):boolean{
 if(preview.fen!==refined.fen||preview.ply!==refined.ply||preview.nodes!==PREVIEW_NODES||refined.nodes!==REFINE_NODES)return false;
 return (preview.grade==='loss'||preview.grade==='mate_change')&&preview.grade===refined.grade;
}
export function branch(fen:string,moves:readonly string[],count:number):{position:Position;san:readonly string[];last:string|null}{
 if(!Number.isInteger(count)||count<0||count>moves.length)throw Error('invalid_branch_index');
 let p=readPosition(canonicalFen(fen));const san:string[]=[];
 for(const u of moves.slice(0,count)){const r=applyLegalMove(p.fen,parseUci(u));if(!r.ok)throw Error('invalid_branch');p=r.position;san.push(r.move.san)}
 return {position:p,san,last:count?moves[count-1]!:null};
}
