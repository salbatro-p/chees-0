import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {readPosition,parseUci,applyLegalMove,replayLine} from '../../chess-domain/src/rules.ts';
import {ENGINE_ID} from '../../chess-ai/src/types.ts';
import type {Snapshot,Score,SearchResult,PV} from '../../chess-ai/src/types.ts';
import type {SearchOptions} from '../../chess-ai/src/session.ts';
import {reviewSource,exactProof,goalAnswers,compare,moverScore,analyzePly,assessAlternative,branch,stableConcern,PREVIEW_NODES,REFINE_NODES} from '../src/review.ts';
import type {Searcher} from '../src/review.ts';
import {TRANSFERS,validateTransfers,emptyBook,makeCard,change,decodeBook,encodeBook,transfer,DAY} from '../src/notebook.ts';
const time=1780000000000,fen='7k/8/5KQ1/8/8/8/8/8 w - - 0 1';
function finished(f=fen,m?:string,id='g'){
 let g=createGame(id,f);const move=m??g.position.legal.find(x=>!x.san.endsWith('#'))!.uci;
 const r=dispatch(g,{id:'m',expectedRevision:0,type:'move',actor:g.position.turn,intent:parseUci(move)},0);assert(r.ok);g=r.game;
 if(g.status!=='ended'){const a=dispatch(g,{id:'end',expectedRevision:g.revision,type:'import_result',score:'1/2-1/2'},0);assert(a.ok);g=a.game}
 return g
}
const score=(value:number,kind:'cp'|'mate'='cp',bound:Score['bound']='exact'):Score=>({kind,value,bound});
function line(s:Snapshot,u:string,v:Score,rank=1):PV{return {rank,depth:12,nodes:100,score:v,uci:[u],san:replayLine(s.fen,[u])}}
function fake(best: string,played: string,calls:SearchOptions[],bestScore=score(250),playedScore=score(50)):Searcher{
 return {async search(s,o){calls.push(o);const root=o.rootMoves?.[0]??best, v=root===played?playedScore:bestScore;return {engine:ENGINE_ID,snapshot:s,bestmove:root,lines:[line(s,root,v)],nodesBudget:o.nodes,elapsedMs:0}}}
}
test('finished-only review; all actual plies retain exact FEN and original history',()=>{
 assert.throws(()=>reviewSource(createGame('live')),/finished_game_required/);
 const g=finished(),src=reviewSource(g);assert.equal(src.plies.length,1);assert.equal(src.plies[0]!.before.fen,fen);assert.equal(src.plies[0]!.afterFen,g.position.fen);assert.equal(src.plies[0]!.side,'w');
 const corrupted={...g,moves:[{...g.moves[0]!,san:'Qz8'}]};assert.throws(()=>reviewSource(corrupted),/invalid_review_history/);
});
test('QA-033 perspective for black and white, invert bounds, mate never mapped to cp',()=>{
 for(const c of ['w','b'] as const){assert.deepEqual(moverScore(score(90),c,c),score(90));assert.deepEqual(moverScore(score(90),c,c==='w'?'b':'w'),score(-90));}
 assert.deepEqual(moverScore(score(3,'mate','lower'),'b','w'),score(-3,'mate','upper'));
 assert.deepEqual(compare(score(3,'mate'),score(50)),{grade:'mate_change',gap:null});
 assert.deepEqual(compare(score(3,'mate'),score(7,'mate')),{grade:'close',gap:null});
 assert.equal(compare(score(200,'cp','upper'),score(0)).grade,'uncertain');
 assert.equal(compare(score(100),score(151)).grade,'uncertain');assert.equal(compare(score(100),score(140)).grade,'close');
});
test('QA-032 forced same-root comparison and valid PV/SAN branches',async()=>{
 const p=reviewSource(finished()).plies[0]!,best=goalAnswers(fen,'mate_one')[0]!,calls:SearchOptions[]=[];
 const result=await analyzePly(fake(best,p.played,calls),p,PREVIEW_NODES,1);assert.equal(calls.length,2);assert.deepEqual(calls[1]!.rootMoves,[p.played]);assert.equal(result.gap,200);assert.equal(result.grade,'loss');
 assert.equal(branch(fen,[best],1).position.checkmate,true);assert.throws(()=>branch(fen,['a1a8'],1));assert.throws(()=>branch(fen,[best],2));
});
test('QA-032 stale search snapshot, fabricated SAN and illegal PV do not publish valid line',async()=>{
 const p=reviewSource(finished()).plies[0]!,base=fake(p.played,p.played,[]);
 await assert.rejects(analyzePly({async search(s,o){const r=await base.search(s,o);return {...r,snapshot:{...s,revision:99}}}},p,PREVIEW_NODES,1),/stale/);
 const result=await analyzePly({async search(s,o){const r=await base.search(s,o);return {...r,lines:[{...r.lines[0]!,san:['fake']}]}}},p,PREVIEW_NODES,1);assert.equal(result.best,null);assert.equal(result.grade,'uncertain');
});
test('QA-034 alternative may be outside MultiPV; compare fresh forced root; close not rejected',async()=>{
 const p=reviewSource(finished()).plies[0]!,best=goalAnswers(fen,'mate_one')[0]!,calls:SearchOptions[]=[];
 const s=fake(best,p.played,calls,score(100),score(80));const r=await analyzePly(s,p,REFINE_NODES,3);
 const alt=p.before.legal.find(u=>u!==p.played&&u!==best)!;const v=await assessAlternative(s,p,r,alt);assert.deepEqual(calls.at(-1)!.rootMoves,[alt]);assert.equal(v.grade,'close');
});
test('cancellation aborts publication even if transport ignores signal',async()=>{
 const p=reviewSource(finished()).plies[0]!,controller=new AbortController(),base=fake(p.played,p.played,[]);
 await assert.rejects(analyzePly({async search(s,o){controller.abort();return base.search(s,o)}},p,PREVIEW_NODES,1,controller.signal));
});
test('exact mate missed and opponent immediate mate proof accepts every solution, refutations legal',()=>{
 const p=reviewSource(finished()).plies[0]!,proof=exactProof(p)!;assert.equal(proof.goal,'mate_one');assert.deepEqual(proof.answers,goalAnswers(fen,'mate_one'));
 for(const t of TRANSFERS.filter(t=>t.goal==='avoid_mate_one')){
  const bad=readPosition(t.fen).legal.find(m=>!t.answers.includes(m.uci))!,p=reviewSource(finished(t.fen,bad.uci,t.id)).plies[0]!,pr=exactProof(p)!;assert.equal(pr.goal,'avoid_mate_one');assert.deepEqual(pr.answers,t.answers);
  for(const u of pr.refutation){const a=applyLegalMove(p.afterFen,parseUci(u));assert(a.ok&&a.position.checkmate)}
 }
});
test('24 new original transfer candidates recompute exact answers and disjoint symmetry from P03',()=>{
 validateTransfers();assert.equal(TRANSFERS.length,24);assert.equal(TRANSFERS.filter(x=>x.goal==='mate_one').length,12);for(const t of TRANSFERS)assert(t.answers.length&&t.answers.length<readPosition(t.fen).legal.length)
});
test('QA-037 personal card source, due, idempotency, unique fresh test, round trip and failure reschedule',()=>{
 const s=reviewSource(finished()),p=s.plies[0]!;let b=emptyBook();const c=makeCard(s,p,undefined,undefined,b,time);assert.equal(c.skill,'F07');assert(c.transferId);b=change(b,{type:'add',card:c});assert.equal(b.entries[0]!.dueAt,time);
 assert.equal(change(b,{type:'add',card:c}),b);assert.throws(()=>change(b,{type:'open_transfer',cardId:c.id,at:time}),/transfer_locked/);
 const first={type:'attempt' as const,cardId:c.id,id:'wrong',kind:'recall' as const,uci:p.played,at:time};b=change(b,first);assert.equal(b.entries[0]!.dueAt,time+DAY);assert.equal(change(b,first),b);
 assert.throws(()=>change(b,{...first,id:'early',at:time+1}),/not_due/);
 const good=goalAnswers(p.before.fen,'mate_one')[0]!;b=change(b,{...first,id:'right',uci:good,at:time+DAY});assert(b.entries[0]!.attempts[1]!.correct);
 b=change(b,{type:'open_transfer',cardId:c.id,at:time+DAY});assert.deepEqual(decodeBook(encodeBook(b)),b);
 const t=transfer(c.transferId);b=change(b,{type:'attempt',cardId:c.id,id:'transfer',kind:'transfer',uci:t.answers[0]!,at:time+DAY});assert.deepEqual(decodeBook(encodeBook(b)),b);
 assert.throws(()=>change(b,{type:'attempt',cardId:c.id,id:'again',kind:'transfer',uci:t.answers[0]!,at:time+DAY}),/transfer_locked/);
 const s2=reviewSource(finished(fen,undefined,'second')),c2=makeCard(s2,s2.plies[0]!,undefined,undefined,b,time);assert.notEqual(c2.transferId,c.transferId);
});
test('tampered card proof / source ply / forged replay rejected',()=>{
 const s=reviewSource(finished()),c=makeCard(s,s.plies[0]!,undefined,undefined,emptyBook(),time);
 assert.throws(()=>change(emptyBook(),{type:'add',card:{...c,sourceFingerprint:'wrong'}}));
 assert(c.basis.kind==='exact');const proof=c.basis.proof;assert.throws(()=>change(emptyBook(),{type:'add',card:{...c,basis:{kind:'exact',proof:{...proof,answers:['a1a8']}}}}));
 const b=change(emptyBook(),{type:'add',card:c});assert.throws(()=>decodeBook(encodeBook({...b,entries:[{...b.entries[0]!,dueAt:time+42}]})),/mismatch/);
});
test('engine-only cards require stable two-budget concern, never pretend unique solution',async()=>{
 const g=finished(undefined,undefined,'not-mate'); // use normal opening instead
 const o=reviewSource(finished('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1','a2a3','opening')),p=o.plies[0]!;
 const s=fake('e2e4',p.played,[]),a=await analyzePly(s,p,PREVIEW_NODES,1),r=await analyzePly(s,p,REFINE_NODES,3);
 assert(stableConcern(a,r));assert.throws(()=>makeCard(o,p,a,undefined,emptyBook(),time),/insufficient/);
 const c=makeCard(o,p,a,r,emptyBook(),time);assert.equal(c.skill,'C02');assert.equal(c.transferId,null);assert.equal(c.basis.kind,'engine');const b=change(emptyBook(),{type:'add',card:c});assert.deepEqual(decodeBook(encodeBook(b)),b);assert.throws(()=>change(b,{type:'attempt',cardId:c.id,id:'x',kind:'recall',uci:'e2e4',at:time}),/invalid_attempt/);
});
