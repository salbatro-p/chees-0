import assert from 'node:assert/strict';
import {test} from 'node:test';
import {INITIAL_FEN,perft,readPosition,applyLegalMove,parseUci,canonicalFen,auditUndo,squareAt} from '../src/rules.ts';
const corpus=[
 ['initial',INITIAL_FEN,[1,20,400,8902,197281]],
 ['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',[1,48,2039,97862,4085603]],
 ['position3','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',[1,14,191,2812,43238]],
 ['position4','r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',[1,6,264,9467,422333]]
] as const;
for(const [name,fen,expected] of corpus)test('canonical perft '+name+' d0–d4',()=>assert.deepEqual(expected.map((_,i)=>perft(fen,i)),expected));
test('seeded make/unmake identity including rights and counters',()=>{
 let seed=32857;
 for(let n=0;n<24;n++){
  let p=readPosition(INITIAL_FEN);const moves:string[]=[];
  for(let j=0;j<60&&p.legal.length;j++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const chosen=p.legal[seed%p.legal.length]!;const a=applyLegalMove(p.fen,parseUci(chosen.uci));assert(a.ok);p=a.position;moves.push(chosen.uci);
  }
  assert(auditUndo(INITIAL_FEN,moves));
 }
});
test('pin and self-check rejected',()=>assert.equal(applyLegalMove('k3r3/8/8/8/8/8/4R3/4K3 w - - 0 1',parseUci('e2d2')).ok,false));
test('castling through check and rights loss on return',()=>{
 assert.equal(applyLegalMove('k4r2/8/8/8/8/8/8/4K2R w K - 0 1',parseUci('e1g1')).ok,false);
 let p=readPosition('k7/8/8/8/8/8/8/4K2R w K - 0 1');
 for(const u of ['h1h2','a8b8','h2h1','b8a8']){const a=applyLegalMove(p.fen,parseUci(u));assert(a.ok);p=a.position}
 assert.equal(p.legal.some(x=>x.uci==='e1g1'),false);
 const c=applyLegalMove('k7/8/8/8/8/8/8/4K2R w K - 0 1',parseUci('e1g1'));assert(c.ok);assert(c.position.pieces.some(x=>x.square==='f1'&&x.type==='r'));
});
test('en passant legal vs exposed king and repetition key',()=>{
 const legal='k7/8/8/3pP3/8/8/8/4K3 w - d6 0 1',pinned='k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
 const a=applyLegalMove(legal,parseUci('e5d6'));assert(a.ok);assert(!a.position.pieces.some(x=>x.square==='d5'));
 assert.equal(applyLegalMove(pinned,parseUci('e5d6')).ok,false);
 assert.notEqual(readPosition(legal).key,readPosition(legal.replace('d6','-')).key);
 assert.equal(readPosition(pinned).key,readPosition(pinned.replace('d6','-')).key);
});
test('all four promotions for both colors; no default',()=>{
 for(const [fen,prefix] of [['7k/P7/8/8/8/8/8/7K w - - 0 1','a7a8'],['7k/8/8/8/8/8/p7/7K b - - 0 1','a2a1']] as const){
  assert.deepEqual(applyLegalMove(fen,parseUci(prefix)),{ok:false,reason:'promotion_required'});
  for(const type of ['q','r','b','n']){const a=applyLegalMove(fen,parseUci(prefix+type));assert(a.ok);assert(a.position.pieces.some(p=>p.square===prefix.slice(2)&&p.type===type))}
 }
});
test('FEN invalid kings, false castling, false en-passant, inactive in check, counters',()=>{
 for(const f of ['7k/8/8/8/8/8/8/8 w - - 0 1','7k/8/8/8/8/8/8/7K w K - 0 1','7k/8/8/8/8/8/8/7K w - d6 0 1','7k/7R/8/8/8/8/8/7K w - - 0 1','7k/8/8/8/8/8/8/7K w - - 0 0'])assert.throws(()=>canonicalFen(f));
});
test('board orientation stable and unique',()=>{for(const flip of [false,true]){const a=Array.from({length:64},(_,i)=>squareAt(Math.floor(i/8),i%8,flip));assert.equal(new Set(a).size,64);assert.equal(a[0],flip?'h1':'a8')}});
