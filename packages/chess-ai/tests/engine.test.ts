import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame,dispatch,restore} from '../../chess-domain/src/game.ts';
import type {Opponent} from '../../chess-domain/src/opponent.ts';
import {INITIAL_FEN,parseUci} from '../../chess-domain/src/rules.ts';
import {encode,decode} from '../../chess-domain/src/record.ts';
import {UciSession} from '../src/session.ts';
import {snapshot,matches,ENGINE_ID} from '../src/types.ts';
import type {Transport,SearchResult} from '../src/types.ts';
import {parseInfo,whiteScore,bestMove} from '../src/parser.ts';
import {choose,PROFILES} from '../src/policy.ts';
const initial=createGame('game');
const opp:Opponent={kind:'stockfish-local-v1',human:'w',profile:'explore',style:'initiative',seed:42};
class Fake implements Transport{
 commands:string[]=[];closed=false;listeners=new Set<(line:string)=>void>();failures=new Set<(e:Error)=>void>();
 mode:'normal'|'hang'|'illegal'|'error'='normal';
 send(line:string){this.commands.push(line);if(this.closed)throw Error('closed');
  const reply=(x:string)=>queueMicrotask(()=>this.emit(x));
  if(line==='uci')reply('id name Stockfish 19 Lite WASM\nuciok');
  else if(line==='isready')reply('readyok');
  else if(line.startsWith('go ')){
   if(this.mode==='normal')reply('info depth 7 multipv 1 score cp 35 nodes 104 pv e2e4 e7e5\ninfo depth 7 multipv 2 score cp 12 nodes 104 pv d2d4 d7d5\nbestmove e2e4');
   if(this.mode==='illegal')reply('bestmove e2e5');
   if(this.mode==='error')queueMicrotask(()=>{for(const cb of this.failures)cb(Error('transport_error'))});
  }
 }
 emit(line:string){for(const cb of [...this.listeners])cb(line)}
 listen(line:(text:string)=>void,fail:(err:Error)=>void){this.listeners.add(line);this.failures.add(fail);return()=>{this.listeners.delete(line);this.failures.delete(fail)}}
 close(){this.closed=true}
}
test('parse score and full PV; reject malformed, illegal and overflow lines',()=>{
 const p=parseInfo('info depth 9 multipv 2 score cp -42 upperbound nodes 1000 pv e2e4 e7e5',INITIAL_FEN);
 assert.deepEqual(p?.san,['e4','e5']);assert.deepEqual(p?.score,{kind:'cp',value:-42,bound:'upper'});
 assert.equal(parseInfo('info depth 9 score cp 12 pv e2e4 e7e4',INITIAL_FEN),null);
 assert.equal(parseInfo('info string depth 9 score cp 12 pv e2e4',INITIAL_FEN),null);
 assert.equal(parseInfo('info depth 9 score cp abc pv e2e4',INITIAL_FEN),null);
 assert.throws(()=>bestMove('bestmove e2e9'));
 assert.equal(bestMove('bestmove (none)'),null);
});
test('score perspective flips CP / mate sign and bound for Black',()=>{
 assert.deepEqual(whiteScore({kind:'mate',value:3,bound:'lower'},'b'),{kind:'mate',value:-3,bound:'upper'});
 assert.equal(whiteScore({kind:'cp',value:-50,bound:'exact'},'b').value,50);
});
test('UCI ready, same generation reuse, clear hash and position history',async()=>{
 const t=new Fake(),s=new UciSession(()=>t);
 const a=await s.search(snapshot(initial),{nodes:500,multiPV:2});
 assert.equal(a.bestmove,'e2e4');assert.equal(a.lines.length,2);
 await s.search(snapshot(initial),{nodes:400,multiPV:2});
 assert.equal(t.commands.filter(x=>x==='uci').length,1);assert.equal(t.commands.filter(x=>x==='setoption name Clear Hash').length,2);assert.equal(t.listeners.size,0);
 s.close();assert(t.closed);
});
test('cancel and restart ignores old generation and rejects simultaneous job',async()=>{
 const created:Fake[]=[];const s=new UciSession(()=>{const r=new Fake();if(!created.length)r.mode='hang';created.push(r);return r});
 const old=s.search(snapshot(initial),{nodes:100,multiPV:2});
 await assert.rejects(s.search(snapshot(initial),{nodes:100,multiPV:2}),/busy/);
 await new Promise(r=>setTimeout(r,5));s.cancel();await assert.rejects(old,/cancelled/);assert(created[0]!.closed);
 const next=s.search(snapshot(initial),{nodes:200,multiPV:2});created[0]!.emit('bestmove d2d4');assert.equal((await next).bestmove,'e2e4');assert.equal(created.length,2);s.close();
});
test('timeout, illegal move and transport failure clear generation; no fallback',async()=>{
 const modes=['hang','illegal','error','normal'] as const,created:Fake[]=[];
 const s=new UciSession(()=>{const f=new Fake();f.mode=modes[created.length]!;created.push(f);return f});
 for(const expected of [/timeout/,/illegal_engine_bestmove/,/transport_error/])await assert.rejects(s.search(snapshot(initial),{nodes:200,multiPV:2,timeoutMs:60}),expected);
 assert(created.slice(0,3).every(t=>t.closed));assert.equal((await s.search(snapshot(initial),{nodes:500,multiPV:2})).bestmove,'e2e4');s.close();
});
test('terminal bypasses transport, rejects forged history and budget, identity includes game/revision/FEN',async()=>{
 const s=new UciSession(()=>{throw Error('unexpected creation')});
 const m=createGame('m','7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
 assert.equal((await s.search(snapshot(m),{nodes:1,multiPV:1})).bestmove,null);
 await assert.rejects(s.search({...snapshot(initial),history:['e2e4']},{nodes:1,multiPV:1}),/history_position_mismatch/);
 await assert.rejects(s.search(snapshot(initial),{nodes:0,multiPV:1}),/invalid_search_budget/);
 assert(!matches(snapshot(initial),createGame('different')));
 await assert.rejects(s.search(snapshot(initial),{nodes:1,multiPV:1,rootMoves:['e2e5']}),/invalid_root_moves/);
});
test('opponent fixed across successful moves and durable replay; source enforcement both colors',()=>{
 let game=createGame('fixed',INITIAL_FEN,{initialMs:null,incrementMs:0},opp);
 // Mutation of original input cannot change game profile.
 const changed={...opp};const g2=createGame('clone',INITIAL_FEN,{initialMs:null,incrementMs:0},changed);changed.profile='challenge';assert.equal(g2.initial.opponent?.profile,'explore');
 const white=dispatch(game,{id:'w',expectedRevision:0,type:'move',actor:'w',source:'engine',intent:parseUci('e2e4')},0);assert.deepEqual(white,{ok:false,reason:'wrong_source'});
 const a=dispatch(game,{id:'w',expectedRevision:0,type:'move',actor:'w',intent:parseUci('e2e4')},0);assert(a.ok);game=a.game;
 assert.deepEqual(dispatch(game,{id:'b',expectedRevision:1,type:'move',actor:'b',intent:parseUci('e7e5')},0),{ok:false,reason:'wrong_source'});
 const b=dispatch(game,{id:'b',expectedRevision:1,type:'move',actor:'b',source:'engine',intent:parseUci('e7e5')},0);assert(b.ok);assert.deepEqual(decode(encode(b.game)),b.game);assert.equal(b.game.initial.opponent?.seed,42);assert.deepEqual(restore(b.game.initial,b.game.events),b.game);
 assert.throws(()=>createGame('bad',INITIAL_FEN,{initialMs:null,incrementMs:0},{...opp,seed:-1}));
 assert.deepEqual(dispatch(b.game,{id:'o',expectedRevision:2,type:'offer',actor:'w'},0),{ok:false,reason:'wrong_source'});
});
test('deterministic choice uses bounded exact candidates; mate preserved; challenge bestmove',()=>{
 const PV=(cp:number,u:string,rank:number)=>({rank,depth:5,nodes:100,score:{kind:'cp',value:cp,bound:'exact'} as const,uci:[u],san:[u]});
 const result:SearchResult={engine:ENGINE_ID,snapshot:snapshot(initial),bestmove:'e2e4',lines:[PV(80,'e2e4',1),PV(30,'d2d4',2),PV(-120,'a2a3',3)],nodesBudget:1200,elapsedMs:10};
 for(let seed=0;seed<100;seed++){const p={...opp,seed};const a=choose(result,p,3);assert(['e2e4','d2d4'].includes(a));assert.equal(choose(result,p,3),a)}
 assert.equal(choose(result,{...opp,profile:'challenge'},3),'e2e4');
 const mate={...result,lines:[{...result.lines[0]!,score:{kind:'mate',value:2,bound:'exact'} as const},result.lines[1]!]};
 assert.equal(choose(mate,opp,3),'e2e4');
 assert(PROFILES.explore.nodes<PROFILES.balanced.nodes&&PROFILES.balanced.nodes<PROFILES.challenge.nodes);
});
