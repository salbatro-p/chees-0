/**
 * Exploratory, paired engine-relative baseline, not human or Elo calibration.
 * Fixture generation fixed before scores; paired bootstrap over positions, not plies.
 */
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {INITIAL_FEN,parseUci} from '../../chess-domain/src/rules.ts';
import {PROFILE_IDS} from '../../chess-domain/src/opponent.ts';
import type {Opponent} from '../../chess-domain/src/opponent.ts';
import {nodeTransport} from './node-transport.ts';
import {UciSession} from '../src/session.ts';
import {snapshot} from '../src/types.ts';
import type {Score} from '../src/types.ts';
import {PROFILES,choose} from '../src/policy.ts';
import assert from 'node:assert/strict';
const exe=process.env.STOCKFISH_JS;if(!exe)throw Error('STOCKFISH_JS required');
const session=new UciSession(()=>nodeTransport(resolve(exe)));
const count=24,referenceNodes=100000,forcedNodes=100000;
let rng=0x6dca9b37;
function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng}
const fixtures=[];
for(let i=0;i<count;i++){
 let g=createGame('cal-'+i),target=6+i%13;
 for(let j=0;j<target&&g.status==='running';j++){
  const moves=g.position.legal;const preferred=moves.filter(m=>/^[a-h][27]/.test(m.uci)||/^[a-h][18]/.test(m.uci));
  const pool=j<8&&preferred.length?preferred:moves;
  const m=pool[random()%pool.length]!;
  const r=dispatch(g,{id:'f-'+j,expectedRevision:g.revision,type:'move',actor:g.position.turn,intent:parseUci(m.uci)},0);assert(r.ok);g=r.game;
 }
 if(g.status==='running')fixtures.push(g);
}
const rows: Array<{id:string;fen:string;history:readonly string[];reference:{move:string|null;score:Score|null};profiles:Array<{profile:string;move:string;score:Score|null;cpGap:number|null;agrees:boolean;elapsedMs:number}>}>=[];
try{
 for(const g of fixtures){
  const s=snapshot(g);const ref=await session.search(s,{nodes:referenceNodes,multiPV:1});
  const refscore=ref.lines.find(p=>p.rank===1&&p.uci[0]===ref.bestmove)?.score??null;
  const cache=new Map<string,Score|null>(),profiles=[];
  // Evaluate chosen moves on the same root, using the same larger budget. No game-strength claim.
  for(const profile of PROFILE_IDS){
   const opp:Opponent={kind:'stockfish-local-v1',human:g.position.turn==='w'?'b':'w',profile,style:'balanced',seed:0x9f19+rows.length};
   const p=PROFILES[profile],result=await session.search(s,{nodes:p.nodes,multiPV:p.multiPV}),move=choose(result,opp,g.moves.length);
   if(!cache.has(move)){
    const forced=await session.search(s,{nodes:forcedNodes,multiPV:1,rootMoves:[move]});assert.equal(forced.bestmove,move);
    cache.set(move,forced.lines.find(pv=>pv.rank===1&&pv.uci[0]===move)?.score??null);
   }
   const score=cache.get(move)??null,cpGap=score?.kind==='cp'&&score.bound==='exact'&&refscore?.kind==='cp'&&refscore.bound==='exact'?refscore.value-score.value:null;
   profiles.push({profile,move,score,cpGap,agrees:move===ref.bestmove,elapsedMs:result.elapsedMs});
  }
  rows.push({id:g.initial.id,fen:g.position.fen,history:s.history,reference:{move:ref.bestmove,score:refscore},profiles});console.log('calibration',rows.length,'/',fixtures.length);
 }
 function bootstrap(values:number[]){
  if(!values.length)return null;let seed=8265;const samples:number[]=[];
  for(let i=0;i<2000;i++){let sum=0;for(let j=0;j<values.length;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;sum+=values[seed%values.length]!}samples.push(sum/values.length)}
  samples.sort((a,b)=>a-b);return {n:values.length,mean:values.reduce((a,b)=>a+b,0)/values.length,ci95:[samples[50],samples[1949]]}
 }
 const summary=PROFILE_IDS.map(profile=>{const ps=rows.map(r=>r.profiles.find(p=>p.profile===profile)!);const gaps=ps.flatMap(p=>p.cpGap===null?[]:[p.cpGap]);return {profile,positions:ps.length,referenceAgreement:ps.filter(p=>p.agrees).length,agreementFraction:bootstrap(ps.map(p=>Number(p.agrees))),signedCpGap:bootstrap(gaps),negativeGapCount:gaps.filter(x=>x<0).length,nonComparable:ps.length-gaps.length}});
 const result={scope:'Exploratory engine-relative calibration only; synthetic seeded positions; reference is finite Stockfish 19 Lite, not ground truth; bootstrapped CI describes this sample, not human/Elo strength',fixtureGenerator:'LCG seed 0x6dca9b37, 6–18 ply, early preferred moves, no tuning on results',referenceNodes,forcedNodes,positions:rows.length,summary,rows};
 writeFileSync('evidence/p02/calibration.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(summary,null,2));
}finally{session.close()}
