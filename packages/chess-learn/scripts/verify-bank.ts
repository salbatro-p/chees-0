import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {ITEMS,validateBank} from '../src/content.ts';
import {validateGraph,SKILLS,ACTIVE_IDS} from '../src/graph.ts';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {parseUci} from '../../chess-domain/src/rules.ts';
import {snapshot} from '../../chess-ai/src/types.ts';
import {UciSession} from '../../chess-ai/src/session.ts';
import {nodeTransport} from '../../chess-ai/scripts/node-transport.ts';
const exe=process.env.STOCKFISH_JS;if(!exe)throw Error('STOCKFISH_JS required');
assert.deepEqual(validateGraph(SKILLS),[]);assert.deepEqual(validateBank(),[]);
const mates=ITEMS.filter(i=>i.goal.kind==='mate_one'), classifications=ITEMS.filter(i=>i.goal.kind==='classify');
const checkedClassifications=[];
for(const i of classifications){
 const g=createGame(i.id,i.fen);
 const actual=g.result?.reason==='checkmate'?'mate':g.result?.reason==='stalemate'?'stalemate':g.result?.reason==='dead_material'?'dead_material':g.status==='running'?'ongoing':g.result?.reason;
 assert.equal(actual,i.proof.answers[0],i.id);checkedClassifications.push({id:i.id,actual});
}
const session=new UciSession(()=>nodeTransport(resolve(exe)));
const results=[];
try{
 for(const i of mates){
  const g=createGame(i.id,i.fen), searches=[];
  for(const nodes of [2000,20000]){
   const r=await session.search(snapshot(g),{nodes,multiPV:1});
   assert(r.bestmove&&i.proof.answers.includes(r.bestmove),i.id+' '+nodes+' '+r.bestmove);
   const a=dispatch(g,{id:'engine-'+nodes,expectedRevision:0,type:'move',actor:g.position.turn,intent:parseUci(r.bestmove)},0);
   assert(a.ok&&a.game.result?.reason==='checkmate',i.id);
   searches.push({nodesRequested:nodes,bestmove:r.bestmove,verifiedResult:'checkmate'});
  }
  results.push({id:i.id,partition:i.partition,accepted:i.proof.answers,searches});
 }
 const out={scope:'Mechanical rule proofs on 133 original candidates; actual Stockfish 19 Lite Single independent implementation cross-check on 19 mate-in-one positions at two node budgets; not coaching or efficacy validation',bankSha256:createHash('sha256').update(readFileSync('packages/chess-learn/data/items.json')).digest('hex'),graphSkills:SKILLS.length,counts:ACTIVE_IDS.map(skill=>({skill,diagnostic:ITEMS.filter(i=>i.skill===skill&&i.partition==='diagnostic').length,practice:ITEMS.filter(i=>i.skill===skill&&i.partition==='practice').length,transfer:ITEMS.filter(i=>i.skill===skill&&i.partition==='transfer').length})),classificationChecks:checkedClassifications,mateEngineChecks:results,sourceGameHistories:ITEMS.filter(i=>i.provenance.kind==='seeded-legal-game').length,composed:ITEMS.filter(i=>i.provenance.kind==='original-composed').length};
 writeFileSync('evidence/p03/content-validation.json',JSON.stringify(out,null,2)+'\n');
 console.log('PASS',ITEMS.length,'mechanical item checks;',classifications.length,'reducer classifications;',results.length*2,'actual engine searches');
}finally{session.close()}
