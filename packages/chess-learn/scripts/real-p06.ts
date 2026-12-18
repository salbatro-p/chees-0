import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {CATALOG} from '../src/p06-catalog.ts';
import {engineSnapshot,inspect,newRun} from '../src/p06-state.ts';
import {readPosition} from '../../chess-domain/src/rules.ts';
import {UciSession} from '../../chess-ai/src/session.ts';
import {nodeTransport} from '../../chess-ai/scripts/node-transport.ts';
const path=process.env.STOCKFISH_JS;if(!path)throw Error('STOCKFISH_JS required');
const records=[];const session=new UciSession(()=>nodeTransport(path));
try{
 for(const l of CATALOG){if(l.mode!=='engine'||process.env.ONLY_LAB&&l.id!==process.env.ONLY_LAB)continue;let r=newRun(l.id,'integration-'+l.id,0);const replies=[];
  while(inspect(r).status==='playing'){
   const v=inspect(r),p=readPosition(v.fen),snap=v.next?engineSnapshot(r,v):{gameId:r.id,revision:r.moves.length,fen:p.fen,initialFen:l.fen,history:r.moves.map(m=>m.uci),legal:p.legal.map(m=>m.uci),turn:p.turn};
   const result=await session.search(snap,{nodes:15000,multiPV:1,timeoutMs:20000});assert(result.bestmove&&snap.legal.includes(result.bestmove));r={...r,moves:[...r.moves,{source:v.next?'engine':'learner',uci:result.bestmove}]};replies.push({source:r.moves.at(-1)!.source,uci:result.bestmove,elapsedMs:result.elapsedMs});
  }
  const v=inspect(r);console.log(l.id,v.status,v.ownMoves,v.message,v.san.join(' '));assert.equal(v.status,'success',l.id+' did not convert within the declared limit');
  records.push({id:l.id,goal:l.goal,ownMoves:v.ownMoves,limit:v.limit,status:v.status,finalFen:v.fen,san:v.san,replies});
  console.log(l.id,v.status,v.ownMoves+'/'+v.limit)
 }
}finally{session.close()}
const report={scope:'Real pinned UCI engine on both sides; engine-generated learner moves are integration fixtures, not human performance or guaranteed optimal play',nodesPerSearch:15000,engine:'stockfish@19.0.2/lite-single',records};
writeFileSync(new URL('../../../evidence/p06/real-scenarios.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
