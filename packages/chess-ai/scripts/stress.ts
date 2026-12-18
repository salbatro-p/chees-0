/**
 * 1000 seeded local game trajectories using real Stockfish, short search budget.
 * Caps deliberately explicit: this is a transport/legality stress run, not strength testing.
 */
import { resolve } from 'node:path';
import {writeFileSync} from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { UciSession } from '../src/session.ts';
import {nodeTransport} from './node-transport.ts';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {encode,decode} from '../../chess-domain/src/record.ts';
import {INITIAL_FEN,parseUci} from '../../chess-domain/src/rules.ts';
import {snapshot} from '../src/types.ts';
import {choose} from '../src/policy.ts';
import type {Opponent} from '../../chess-domain/src/opponent.ts';
const exe=process.env.STOCKFISH_JS;if(!exe)throw Error('STOCKFISH_JS required');
const max=1000,cap=12,nodes=96;let generations=0;
const session=new UciSession(()=>{generations++;return nodeTransport(resolve(exe))});
const fens=[INITIAL_FEN,'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1','7k/P7/8/8/8/8/8/7K w - - 0 1','7k/8/5KQ1/8/8/8/8/8 w - - 0 1'];
const start=performance.now(),rows:unknown[]=[];let totalPlies=0,totalEngine=0,terminal=0,replayed=0;
try{
 for(let i=0;i<max;i++){
  const opp:Opponent={kind:'stockfish-local-v1',human:i%2?'b':'w',profile:(['explore','balanced','challenge'] as const)[i%3]!,style:i%2?'initiative':'balanced',seed:(0x4f4c72a1+i)>>>0};
  const fen=fens[i%fens.length]!;
  let g=createGame('stress-'+i,fen,{initialMs:null,incrementMs:0},opp),seed=opp.seed,engine=0;const moves:string[]=[];
  for(let ply=0;ply<cap&&g.status==='running';ply++){
   const bot=g.position.turn!==opp.human;let u:string;
   if(bot){const result=await session.search(snapshot(g),{nodes,multiPV:1});u=choose(result,opp,ply);engine++}
   else{seed=(Math.imul(seed,1664525)+1013904223)>>>0;u=g.position.legal[seed%g.position.legal.length]!.uci}
   const before=g.position.turn;const r=dispatch(g,{id:'m-'+ply,expectedRevision:g.revision,type:'move',actor:before,source:bot?'engine':'human',intent:parseUci(u)},0);
   assert(r.ok);g=r.game;assert.equal(g.position.turn,before==='w'?'b':'w');assert.equal(g.revision,ply+1);moves.push(u);
  }
  if(i%25===0){assert.deepEqual(decode(encode(g)),g);replayed++}
  totalEngine+=engine;totalPlies+=moves.length;if(g.status==='ended')terminal++;
  rows.push({i,seed:opp.seed,fixture:i%fens.length,profile:opp.profile,engineMoves:engine,plies:moves.length,result:g.result?.score??null,transcriptSha256:createHash('sha256').update(moves.join(' ')).digest('hex')});
  if((i+1)%100===0)console.log('stress',i+1,'/',max,'engine',totalEngine,'elapsed s',((performance.now()-start)/1000).toFixed(1));
 }
 const result={scope:'Real Stockfish short-budget stress: 1000 bounded trajectories, 12 ply cap, 96 nodes, 1 PV; does not test full-strength profiles or complete games',max,cap,nodes,passed:rows.length,totalPlies,totalEngine,terminal,capped:max-terminal,replayed,generations,illegal:0,crash:0,turnDrift:0,elapsedMs:performance.now()-start,rows};
 writeFileSync('evidence/p02/seeded-stress.json',JSON.stringify(result)+'\n');console.log(JSON.stringify({...result,rows:undefined}));
}finally{session.close()}
