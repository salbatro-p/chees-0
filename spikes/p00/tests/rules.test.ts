import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RulesSpike, START_FEN, squareAt, perft } from '../src/rules-spike.ts';
import type { Square } from 'chess.js';
const KIWI='r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
const submit=(game:RulesSpike,from:Square,to:Square)=>game.submit({from,to,revision:game.snapshot().revision});
test('start perft 0..4 against canonical counts',()=>{
 assert.deepEqual([0,1,2,3,4].map(n=>perft(START_FEN,n)),[1,20,400,8902,197281]);
});
test('Kiwipete perft 1..3, independent canonical reference',()=>{
 assert.deepEqual([1,2,3].map(n=>perft(KIWI,n)),[48,2039,97862]);
});
test('legal e2-e4 produces SAN and turn; wrong turn rejected',()=>{
 const g=new RulesSpike(); assert.equal(g.snapshot().legalUci.length,20);
 assert.deepEqual(submit(g,'e2','e4'),{ok:true,san:'e4',uci:'e2e4',revision:1});
 const after=g.snapshot();assert.equal(after.turn,'b');assert.deepEqual(after.history,['e4']);
 assert.deepEqual(submit(g,'d2','d4'),{ok:false,reason:'illegal_move'});assert.deepEqual(g.snapshot(),after);
});
test('stale revision rejects after reset',()=>{
 const g=new RulesSpike();const revision=g.snapshot().revision;g.reset();
 assert.deepEqual(g.submit({from:'e2',to:'e4',revision}),{ok:false,reason:'stale_revision'});
});
test('self check blocked by library',()=>{
 const g=new RulesSpike('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1');
 assert.deepEqual(submit(g,'e2','d2'),{ok:false,reason:'illegal_move'});
});
test('castling through attacked f1 rejected; legal castling accepted',()=>{
 const g=new RulesSpike('k4r2/8/8/8/8/8/8/4K2R w K - 0 1');
 assert.equal(g.snapshot().legalUci.includes('e1g1'),false);
 const h=new RulesSpike('k7/8/8/8/8/8/8/4K2R w K - 0 1');
 assert.equal(submit(h,'e1','g1').ok,true);
 assert.ok(h.snapshot().pieces.some(p=>p.square==='f1'&&p.type==='r'));
});
test('en passant exposing king blocked; legal en passant commits',()=>{
 const g=new RulesSpike('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
 assert.deepEqual(submit(g,'e5','d6'),{ok:false,reason:'illegal_move'});
 const h=new RulesSpike('k7/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
 assert.equal(submit(h,'e5','d6').ok,true);
 assert.equal(h.snapshot().pieces.some(p=>p.square==='d5'),false);
});
test('promotion is explicit and underpromotion works',()=>{
 const g=new RulesSpike('7k/P7/8/8/8/8/8/7K w - - 0 1');
 assert.deepEqual(submit(g,'a7','a8'),{ok:false,reason:'promotion_required'});
 assert.equal(g.submit({from:'a7',to:'a8',promotion:'n',revision:0}).ok,true);
 assert.ok(g.snapshot().pieces.some(p=>p.square==='a8'&&p.type==='n'));
});
test('checkmate and stalemate terminate spike move acceptance',()=>{
 const mate=new RulesSpike('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
 assert.equal(mate.snapshot().terminal,'checkmate');
 assert.deepEqual(submit(mate,'h8','h7'),{ok:false,reason:'terminal'});
 const stalemate=new RulesSpike('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
 assert.equal(stalemate.snapshot().terminal,'stalemate');
});
test('64 squares unique in each orientation; coordinates flip correctly',()=>{
 for(const flip of [false,true]){
 const squares=Array.from({length:64},(_,i)=>squareAt(Math.floor(i/8),i%8,flip));
 assert.equal(new Set(squares).size,64);assert.equal(squares[0],flip?'h1':'a8');assert.equal(squares[63],flip?'a8':'h1');
 }
 assert.throws(()=>squareAt(-1,0,false));
});
test('invalid FEN rejected before mutation',()=>{
 const g=new RulesSpike();const before=g.snapshot();assert.throws(()=>g.reset('not a fen'));assert.deepEqual(g.snapshot(),before);
});
