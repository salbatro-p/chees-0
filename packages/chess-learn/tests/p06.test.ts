import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {CATALOG,lesson} from '../src/p06-catalog.ts';
import {certificate,change,decodeBook,emptyBook,engineSnapshot,inspect,newRun} from '../src/p06-state.ts';
import type {Run} from '../src/p06-state.ts';
import {achieved,buildCertificate,proofKey} from '../src/p06-proof.ts';
import {readPosition,replayLine} from '../../chess-domain/src/rules.ts';
import {SKILLS} from '../src/graph.ts';
const create=(id:string,variant:0|1=0)=>newRun(id,'test-'+id,42,variant);
const push=(run:Run,uci:string)=>{const v=inspect(run);const next={...run,moves:[...run.moves,{uci,source:v.next?.source??'learner'}]} as Run;inspect(next);return next};
test('P06 catalog canonical legal fixtures, unique IDs, source skill links, 12 legal opening branches',()=>{
 assert.equal(new Set(CATALOG.map(x=>x.id)).size,CATALOG.length);
 assert.equal(CATALOG.filter(x=>x.category==='endgame').length,14);
 assert.equal(CATALOG.filter(x=>x.mode==='opening').length,6);
 assert.equal(CATALOG.filter(x=>x.mode==='engine').length,4);
 for(const l of CATALOG){const p=readPosition(l.fen);assert.equal(p.turn,l.side);assert(p.legal.length>0);assert(SKILLS.some(s=>s.id===l.skill));if(l.mode==='opening')for(const line of l.lines)assert.equal(replayLine(l.fen,line.uci).length,7)}
});
test('P06 deterministic regenerated certificates; every certified attack and every legal reply terminates in objective',()=>{
 let nodes=0,branches=0,leaves=0;
 for(const l of CATALOG){if(l.mode!=='proof')continue;const goal=l.goal,c=certificate(l);assert.deepEqual(c,buildCertificate(l.fen,l.side,l.goal,l.plies));
  const visited=new Set<string>();
  function walk(g:Chess,left:number){
   if(achieved(g,l.side,goal)){leaves++;return}
   assert(left>0);const k=proofKey(g.fen(),left);if(visited.has(k))return;visited.add(k);const n=c.nodes[k]!;assert(n&&n.distance<=left);
   const legal=g.moves({verbose:true}).map(m=>m.lan).sort();const own=g.turn()===l.side;
   if(!own){assert.deepEqual(n.replies,legal);assert(n.replies.includes(n.reply!));if(legal.length>1)branches++}
   const edges=own?n.wins:n.replies;assert(edges.length);for(const u of edges){assert(legal.includes(u));g.move(u);walk(g,left-1);g.undo()}
  }
  walk(new Chess(l.fen),l.plies);assert.equal(visited.size,Object.keys(c.nodes).length);nodes+=visited.size;
 }
 assert(nodes>80&&branches>5&&leaves>20)
});
test('Every certified root alternative succeeds against delay-maximizing defender',()=>{
 for(const l of CATALOG){if(l.mode!=='proof')continue;for(const first of certificate(l).nodes[certificate(l).root]!.wins){let r=push(create(l.id),first);for(let i=0;i<l.plies&&inspect(r).status==='playing';i++){const v=inspect(r);r=push(r,v.next?.uci??v.winning[0]!)}assert.equal(inspect(r).status,'success',l.id+':'+first)}}
});
test('Legal but non-proving move is not rejected as illegal; counterexample played, no false success',()=>{
 let r=push(create('E02'),'h6h5');const v=inspect(r);assert.equal(v.status,'playing');assert.equal(v.next?.source,'proof');assert(v.next?.uci);r=push(r,v.next!.uci!);assert.equal(inspect(r).status,'failed');assert.equal(r.moves.length,2)
});
test('Both safe promotions accepted, knight underpromotion does not meet stated goal; black orientation valid',()=>{
 for(const u of ['a7a8q','a7a8r'])assert.equal(inspect(push(create('E06'),u)).status,'success');
 assert.equal(inspect(push(create('E06'),'a7a8n')).status,'failed');
 assert.equal(inspect(push(create('E08'),'h2h1r')).status,'success')
});
test('All 12 book variants pass plan criteria based on board and move history',()=>{
 for(const l of CATALOG){if(l.mode!=='opening')continue;for(const i of [0,1] as const){let r=create(l.id,i);for(const u of l.lines[i]!.uci)r=push(r,u);const v=inspect(r);assert.equal(v.status,'success');assert(v.criteria.every(x=>x.met));assert(!v.offbook)}}
});
test('Off-book opening reply is legal and lesson continues; alternate development succeeds',()=>{
 let r=create('O03');r=push(r,'g1f3');r=push(r,inspect(r).next!.uci!);r=push(r,'b1c3');let v=inspect(r);assert(v.offbook);assert.equal(v.next?.source,'model');assert(readPosition(v.fen).legal.some(m=>m.uci===v.next?.uci));r=push(r,v.next!.uci!);
 while(inspect(r).status==='playing'){v=inspect(r);if(v.next)r=push(r,v.next.uci!);else{const legal=readPosition(v.fen).legal;const u=legal.find(m=>m.uci==='e2e3')??legal.find(m=>m.uci==='c1f4')??legal.find(m=>m.uci==='h2h3')??legal[0]!;r=push(r,u.uci)}}
 assert.equal(inspect(r).status,'success');assert(inspect(r).offbook)
});
test('Invalid move/actor, forged defense, post-terminal move and unexpected engine reply are rejected',()=>{
 const r=create('E02');assert.throws(()=>push(r,'h6h7q'));assert.throws(()=>inspect({...r,moves:[{uci:'h6d2',source:'engine'}]}));
 const after=push(r,'h6d2');assert(after.moves.length);assert.throws(()=>inspect({...after,moves:[...after.moves,{uci:'a1a2',source:'proof'}]}));
 const done=push(create('E06'),'a7a8q');assert.throws(()=>push(done,'g2g3'));
 assert.throws(()=>engineSnapshot(create('S03')))
});
test('Durable event state: hints, archive, exact replay, no duplicate IDs or unfinished archive',()=>{
 let b=change(emptyBook(),{type:'start',run:create('E06')});b=change(b,{type:'hint'});assert.equal(b.active?.hints,1);
 assert.throws(()=>change(b,{type:'archive',abandon:false}));b=change(b,{type:'move',move:{source:'learner',uci:'a7a8r'}});assert.equal(inspect(b.active!).status,'success');
 b=change(b,{type:'archive',abandon:false});assert.equal(b.history.length,1);assert.deepEqual(decodeBook(JSON.parse(JSON.stringify(b))),b);assert.throws(()=>change(b,{type:'start',run:create('E06')}));
 b=change(b,{type:'start',run:create('E07')});b=change(b,{type:'archive',abandon:true});assert.equal(inspect(b.history[1]!).status,'abandoned');
 assert.throws(()=>decodeBook({...b,history:[...b.history,create('E08')]}))
});
test('Engine scenario snapshots preserve full history and validated color/turn',()=>{
 let r=push(create('S03'),'c2c3');const snap=engineSnapshot(r);assert.equal(snap.turn,'b');assert.deepEqual(snap.history,['c2c3']);assert(snap.legal.length);
 r=push(r,snap.legal[0]!);assert.equal(inspect(r).turn,'w');assert.equal(r.moves[1]!.source,'engine')
});
