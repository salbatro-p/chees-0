import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {UciSession} from '../../chess-ai/src/session.ts';
import {nodeTransport} from '../../chess-ai/scripts/node-transport.ts';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {parseUci,readPosition,replayLine} from '../../chess-domain/src/rules.ts';
import {TRANSFERS,validateTransfers} from '../src/notebook.ts';
import {reviewSource,analyzePly,assessAlternative,exactProof,PREVIEW_NODES,REFINE_NODES} from '../src/review.ts';
const exe=process.env.STOCKFISH_JS;if(!exe)throw Error('STOCKFISH_JS required');
let searches=0;const session=new UciSession(()=>nodeTransport(resolve(exe)));
const s={search(...args:Parameters<typeof session.search>){searches++;return session.search(...args)}};
function game(id:string,fen:string|undefined,moves:readonly string[],finish=true){
 let g=createGame(id,fen);for(const [i,u] of moves.entries()){const r=dispatch(g,{id:'m'+i,expectedRevision:g.revision,type:'move',actor:g.position.turn,intent:parseUci(u)},0);assert(r.ok,id+' '+u);g=r.game}
 if(g.status!=='ended'&&finish){const r=dispatch(g,{id:'end',expectedRevision:g.revision,type:'import_result',score:'1/2-1/2'},0);assert(r.ok);g=r.game}return g
}
const report:unknown[]=[],full:unknown[]=[];validateTransfers();
try{
 for(const t of TRANSFERS){
  const bad=readPosition(t.fen).legal.find(x=>!t.answers.includes(x.uci))!;
  const p=reviewSource(game(t.id,t.fen,[bad.uci])).plies[0]!,proof=exactProof(p);assert(proof&&proof.goal===t.goal);assert.deepEqual(proof.answers,t.answers);
  const a=await analyzePly(s,p,PREVIEW_NODES,1),r=await analyzePly(s,p,REFINE_NODES,3);
  assert(a.best&&a.played&&r.best&&r.played,t.id+' missing validated lines');for(const l of [...r.lines,r.played])assert.deepEqual(replayLine(p.before.fen,l.uci),l.san);
  if(t.goal==='mate_one')assert(t.answers.includes(r.best.uci[0]!),t.id+' engine did not choose immediate mate');
  const alternative=t.answers.at(-1)!;const v=await assessAlternative(s,p,r,alternative);assert(v.line&&v.line.uci[0]===alternative);
  report.push({id:t.id,side:p.side,played:p.played,proof,preview:a,refined:r,alternative:v});console.log(t.id,p.side,a.grade,r.grade);
 }
 for(const [id,moves] of [['fools',['f2f3','e7e5','g2g4','d8h4']],['scholars',['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7']]] as const){
  const g=game(id,undefined,moves,false);assert.equal(g.result?.reason,'checkmate');
  const src=reviewSource(g),rows=[];for(const p of src.plies){const a=await analyzePly(s,p,PREVIEW_NODES,1);rows.push(a);assert(a.best&&a.played);console.log(id,p.ply,p.side,a.grade)}
  full.push({id,result:g.result,plies:rows});
 }
 const result={scope:'Actual Stockfish 19 Lite UCI, 24 composed exact-goal counterfactuals and 11 plies of two complete legal short games; finite searches, not coach review',searches,transferPositions:report,completeGames:full};
 writeFileSync('evidence/p04/real-review.json',JSON.stringify(result,null,2)+'\n');console.log('PASS',report.length,full.length,'searches',searches)
}finally{session.close()}
