import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { UciSession } from '../src/session.ts';
import { nodeTransport } from './node-transport.ts';
import { createGame,dispatch } from '../../chess-domain/src/game.ts';
import type {Game} from '../../chess-domain/src/game.ts';
import { INITIAL_FEN, parseUci } from '../../chess-domain/src/rules.ts';
import { snapshot } from '../src/types.ts';
import { PROFILES,choose } from '../src/policy.ts';
import type {Opponent} from '../../chess-domain/src/opponent.ts';
const exe=process.env.STOCKFISH_JS;if(!exe)throw Error('STOCKFISH_JS required');
let generations=0;const session=new UciSession(()=>{generations++;return nodeTransport(resolve(exe))});
const cases:unknown[]=[],samples:unknown[]=[];
try{
 const g=createGame('initial'),m=createGame('mate','7k/8/5KQ1/8/8/8/8/8 w - - 0 1');
 const start=performance.now();
 const a=await session.search(snapshot(g),{nodes:4000,multiPV:3});assert(a.bestmove&&a.lines.length>=1);cases.push({test:'initial',bestmove:a.bestmove,lines:a.lines,elapsedMs:a.elapsedMs});
 const b=await session.search(snapshot(m),{nodes:3000,multiPV:3});assert(b.bestmove);const played=dispatch(m,{id:'mate',expectedRevision:0,type:'move',actor:'w',intent:parseUci(b.bestmove)},0);assert(played.ok&&played.game.result?.reason==='checkmate');cases.push({test:'mate one',bestmove:b.bestmove,lines:b.lines,elapsedMs:b.elapsedMs});
 const term=await session.search(snapshot(played.game),{nodes:100,multiPV:1});assert.equal(term.bestmove,null);cases.push({test:'terminal',bestmove:null});
 const abort=new AbortController();const old=session.search(snapshot(g),{nodes:500000,multiPV:4,signal:abort.signal});setTimeout(()=>abort.abort(),15);await assert.rejects(old,/cancelled/);
 const recovered=await session.search(snapshot(m),{nodes:3000,multiPV:3});assert(recovered.bestmove&&m.position.legal.some(x=>x.uci===recovered.bestmove));cases.push({test:'cancel and restart',bestmove:recovered.bestmove,generations});
 // Controlled bounded game corpus: engine moves on its assigned color, seeded legal opponent.
 for(let i=0;i<12;i++){
  const opponent:Opponent={kind:'stockfish-local-v1',human:i%2?'b':'w',profile:(['explore','balanced','challenge'] as const)[i%3]!,style:i%2?'initiative':'balanced',seed:1957+i};
  let game=createGame('real-'+i,INITIAL_FEN,{initialMs:null,incrementMs:0},opponent),seed=opponent.seed,engineMoves=0;const moves:string[]=[];
  for(let ply=0;ply<24&&game.status==='running';ply++){
   const bot=game.position.turn!==opponent.human;let u:string;
   if(bot){const p=PROFILES[opponent.profile];const r=await session.search(snapshot(game),{nodes:p.nodes,multiPV:p.multiPV});u=choose(r,opponent,ply);engineMoves++}
   else{seed=(Math.imul(seed,1664525)+1013904223)>>>0;u=game.position.legal[seed%game.position.legal.length]!.uci}
   const r=dispatch(game,{id:'ply-'+ply,expectedRevision:game.revision,type:'move',actor:game.position.turn,source:bot?'engine':'human',intent:parseUci(u)},0);assert(r.ok);game=r.game;moves.push(u);
   assert.equal(game.revision,moves.length);
  }
  samples.push({id:game.initial.id,profile:opponent.profile,style:opponent.style,seed:opponent.seed,engineMoves,plies:moves.length,result:game.result?.score??null,moves});console.log('real game',i,'plies',moves.length,'engine',engineMoves);
 }
 const result={scope:'Actual Stockfish 19 Lite Single via UCI Node process; 12 bounded seeded trajectories, no rating/human likeness claims',generations,elapsedMs:performance.now()-start,cases,samples};
 writeFileSync('evidence/p02/real-engine.json',JSON.stringify(result,null,2)+'\n');console.log('PASS',cases.length,samples.length,'trajectories');
}finally{session.close()}
