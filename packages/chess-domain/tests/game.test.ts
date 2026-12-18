import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame,dispatch,availableClaims,restore,projectedClock} from '../src/game.ts';
import type {Game,Command} from '../src/game.ts';
import {parseUci,INITIAL_FEN,readPosition} from '../src/rules.ts';
import {deadByMaterial,mateCapability,verifyMateWitness} from '../src/adjudication.ts';
import {encode,decode,checksum} from '../src/record.ts';
import {exportPgn,importPgn} from '../src/pgn.ts';
import {TurnAnchor} from '../src/clock.ts';
type Draft=Command extends infer C ? C extends Command ? Omit<C,'id'|'expectedRevision'> : never : never;
const go=(g:Game,c:Draft,elapsed=0)=>dispatch(g,{...c,id:'id_'+g.revision,expectedRevision:g.revision} as Command,elapsed);
function ok(g:Game,c:Draft,elapsed=0):Game{const r=go(g,c,elapsed);assert(r.ok,JSON.stringify(r));return r.game}
function play(g:Game,ucis:readonly string[]):Game{for(const u of ucis)g=ok(g,{type:'move',actor:g.position.turn,intent:parseUci(u)});return g}
const cycle=['g1f3','g8f6','f3g1','f6g8'];
test('checkmate and stalemate initial and post-move terminal',()=>{
 const mate=createGame('m','7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');assert.equal(mate.result?.reason,'checkmate');
 assert.equal(go(mate,{type:'move',actor:'b',intent:parseUci('h8h7')}).ok,false);
 assert.equal(createGame('s','7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result?.reason,'stalemate');
 assert.equal(play(createGame('p'),['f2f3','e7e5','g2g4','d8h4']).result?.score,'0-1');
});
test('repetition third is claimable only; fifth auto',()=>{
 const g=play(createGame('a'),[...cycle,...cycle]);assert.equal(g.status,'running');assert.equal(availableClaims(g).threefold,true);
 assert.equal(ok(g,{type:'claim',actor:'w',basis:'threefold'}).result?.reason,'threefold_claim');
 assert.equal(play(g,[...cycle,...cycle]).result?.reason,'fivefold');
});
test('prospective repetition claim does not commit move',()=>{
 const g=play(createGame('pros'),[...cycle,...cycle.slice(0,3)]);assert.equal(availableClaims(g).threefold,false);
 const claimed=ok(g,{type:'claim',actor:'b',basis:'threefold',prospective:parseUci('f6g8')});assert.equal(claimed.moves.length,7);assert.equal(claimed.result?.reason,'threefold_claim');
});
test('wrong claim fails; prospective 50 claim; 75 auto and mate precedence',()=>{
 const g=createGame('a','7k/8/8/8/8/8/8/K5R1 w - - 99 51');
 assert.deepEqual(go(g,{type:'claim',actor:'w',basis:'fifty'}),{ok:false,reason:'invalid_claim'});
 assert.equal(ok(g,{type:'claim',actor:'w',basis:'fifty',prospective:parseUci('g1g2')}).result?.reason,'fifty_move_claim');
 const a=createGame('b','7k/8/8/8/8/8/8/K5R1 w - - 149 76');
 assert.equal(play(a,['g1g2']).result?.reason,'seventy_five');
 const mate=createGame('c','7k/8/5KQ1/8/8/8/8/8 w - - 149 76');assert.equal(play(mate,['g6g7']).result?.reason,'checkmate');
});
test('dead material safe cases and two knights not automatic draw',()=>{
 assert.equal(createGame('a','7k/8/8/8/8/8/8/K7 w - - 0 1').result?.reason,'dead_material');
 assert.equal(createGame('b','7k/8/8/8/8/8/8/KN6 w - - 0 1').result?.reason,'dead_material');
 assert.equal(deadByMaterial(readPosition('7k/8/8/8/8/8/8/KNN5 w - - 0 1')),false);
 assert.equal(deadByMaterial(readPosition('7k/8/8/8/8/8/6b1/KB6 w - - 0 1')),true);
});
test('actual mate witness or unknown; ignore bogus witness',()=>{
 const p=readPosition(INITIAL_FEN);const c=mateCapability(p,'b');assert.equal(c.kind,'possible');if(c.kind==='possible')assert(verifyMateWitness(p.fen,'b',c.witness));
 assert.equal(verifyMateWitness(p.fen,'b',['e2e4']),false);
 const b=readPosition('7k/8/8/8/8/8/2N5/K6R w - - 0 1');assert.equal(mateCapability(b,'b').kind,'impossible');
});
test('clock respects monotonic elapsed, increment once, failed move unchanged',()=>{
 let g=createGame('clock',INITIAL_FEN,{initialMs:10_000,incrementMs:1000});assert.equal(g.status,'paused');g=ok(g,{type:'resume'});
 assert.deepEqual(projectedClock(g,1500),{w:8500,b:10000});
 const wrong=go(g,{type:'move',actor:'w',intent:parseUci('e2e5')},1500);assert.deepEqual(wrong,{ok:false,reason:'illegal_move'});assert.equal(g.remaining.w,10000);
 const move=ok(g,{type:'move',actor:'w',intent:parseUci('e2e4')},1500);assert.equal(move.remaining.w,9500);assert.equal(move.position.turn,'b');
 assert.deepEqual(dispatch(move,g.events[0]!.command,0),{ok:false,reason:'duplicate_request'});
});
test('clock flag at exact deadline before move; proven possible and impossible',()=>{
 let g=ok(createGame('flag',INITIAL_FEN,{initialMs:1000,incrementMs:500}),{type:'resume'});
 const end=ok(g,{type:'move',actor:'w',intent:parseUci('e2e4')},1000);assert.equal(end.moves.length,0);assert.equal(end.result?.score,'0-1');assert.equal(end.remaining.w,0);
 g=ok(createGame('draw','7k/8/8/8/8/8/8/K5R1 w - - 0 1',{initialMs:1000,incrementMs:0}),{type:'resume'});
 assert.equal(ok(g,{type:'tick'},1000).result?.reason,'flag_impossible');
});
test('promotion pending consumes no commit and flag precedes selection',()=>{
 const g=ok(createGame('promo','7k/P7/8/8/8/8/8/7K w - - 0 1',{initialMs:1000,incrementMs:500}),{type:'resume'});
 assert.deepEqual(go(g,{type:'move',actor:'w',intent:parseUci('a7a8')},500),{ok:false,reason:'promotion_required'});
 const p=ok(g,{type:'move',actor:'w',intent:parseUci('a7a8q')},800);assert.equal(p.remaining.w,700);
 assert.equal(ok(g,{type:'move',actor:'w',intent:parseUci('a7a8q')},1000).moves.length,0);
});
test('pause and recovery represent durable time; fake monotonic anchor',()=>{
 let now=0;const a=new TurnAnchor(()=>now);now=123;assert.equal(a.elapsed(),123);a.reset();now=456;assert.equal(a.elapsed(),333);
 let g=ok(createGame('pause',INITIAL_FEN,{initialMs:5000,incrementMs:0}),{type:'resume'});
 g=ok(g,{type:'pause'},1000);assert.equal(g.remaining.w,4000);assert.equal(projectedClock(g,100000).w,4000);
 g=ok(g,{type:'resume'});g=ok(g,{type:'recover_pause'});assert.equal(g.remaining.w,4000);assert.equal(g.status,'paused');
});
test('explicit local draw offer/accept, stale, wrong actor',()=>{
 const g=createGame('draw'),o=ok(g,{type:'offer',actor:'w'});assert.deepEqual(go(o,{type:'answer',actor:'w',accept:true}),{ok:false,reason:'wrong_actor'});
 assert.equal(ok(o,{type:'answer',actor:'b',accept:true}).result?.reason,'agreement');
 assert.deepEqual(dispatch(o,{id:'stale',expectedRevision:0,type:'move',actor:'w',intent:parseUci('e2e4')},0),{ok:false,reason:'stale_revision'});
});
test('event replay and corruption detection',()=>{
 const g=play(createGame('replay'),['e2e4','e7e5','g1f3','b8c6']);assert.deepEqual(decode(encode(g)),g);assert.deepEqual(restore(g.initial,g.events),g);
 const bad=encode(g);assert.throws(()=>decode({...bad,payload:bad.payload+' '}));
 const r=JSON.parse(bad.payload);r.events[0].command.actor='x';const payload=JSON.stringify(r);assert.throws(()=>decode({version:1,payload,checksum:checksum(payload)}));
});
test('PGN roundtrip initial and nonstandard FEN, typed result',()=>{
 for(const g of [play(createGame('pgn'),['e2e4','e7e5','g1f3']),play(createGame('mate','7k/8/5KQ1/8/8/8/8/8 w - - 0 1'),['g6g7'])]){
  const p=importPgn('copy',exportPgn(g));assert.equal(p.position.fen,g.position.fen);assert.deepEqual(p.moves.map(m=>m.san),g.moves.map(m=>m.san));assert.equal(p.result?.score,g.result?.score);
 }
 const ext=importPgn('ext','[Result "1-0"]\n\n1. e4 1-0');assert.equal(ext.result?.reason,'imported_result');
});
test('PGN malformed, variations, contradictory result and size rejected',()=>{
 for(const s of ['1. e4','1. e9 *','1. e4 (1. d4) *','[Result "0-1"]\n\n1. e4 1-0','1. f3 e5 2. g4 Qh4# 1-0','a'.repeat(100001)])assert.throws(()=>importPgn('bad',s),s.slice(0,30));
});
test('forced capture into dead material is detected without declaring general positions dead',()=>{
 const g=createGame('forced','k7/R1K5/8/8/8/8/8/8 b - - 0 1');
 assert.equal(g.result?.reason,'dead_proven');
 assert.equal(createGame('normal').status,'running');
});
test('mate witness cannot proceed after automatic 75-move or fivefold draw; mate has precedence',()=>{
 const fen='7k/8/5KQ1/8/8/8/8/8 w - - 149 76';
 assert(verifyMateWitness(fen,'w',['g6g7']));
 assert.equal(verifyMateWitness(fen.replace('149','150'),'w',['g6g7']),false);
 assert.equal(verifyMateWitness(fen,'w',['g6g7'],{[readPosition(fen).key]:5}),false);
});
test('unproven resignation keeps the game in adjudication, not a fabricated win',()=>{
 const g=play(createGame('unknown'),['e2e4','c7c5','g1f3','d7d6']);
 const pending=ok(g,{type:'resign',actor:'w'});
 assert.equal(pending.status,'adjudication');assert.equal(pending.result,null);
 assert.deepEqual(go(pending,{type:'prove',witness:['a1a8']}),{ok:false,reason:'invalid_witness'});
 assert.equal(ok(pending,{type:'settle',score:'0-1'}).result?.reason,'local_settlement');
});
