import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ArenaStore } from './store.mjs';
import { arenaServer } from './server.mjs';
const dir=mkdtempSync(join(tmpdir(),'arena-load-')),store=new ArenaStore(join(dir,'arena.sqlite')),server=arenaServer(store);
const pairs=Array.from({length:12},(_,i)=>[store.createAccount('Ivory '+i),store.createAccount('Onyx '+i)]);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const latencies=[],starts=performance.now();
async function call(account,path,body){
 const t=performance.now();const res=await fetch(url+'/api/p09'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+account.credential,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
 const data=await res.json();latencies.push(performance.now()-t);assert.ok(res.ok,JSON.stringify(data));return data;
}
try{
 const ids=await Promise.all(pairs.map(async([a,b])=>{const created=await call(a,'/matches',{mode:'competitive',preset:'10+5',op:randomUUID()});const id=created.state.id;await call(b,'/join',{code:id});return id}));
 const paths=['f2f3','e7e5','g2g4','d8h4'];
 // Each round simultaneously exercises all 12 matches; 24 independent account credentials.
 for(let i=0;i<paths.length;i++)await Promise.all(ids.map(async(id,n)=>{const players=pairs[n],actor=players[i%2];const r=await call(actor,'/matches/'+id+'/command',{op:randomUUID(),revision:i+1,action:{type:'move',uci:paths[i]}});assert.equal(r.state.revision,i+2)}));
 await Promise.all(ids.flatMap((id,n)=>pairs[n].map(async account=>{const {state}=await call(account,'/matches/'+id);assert.equal(state.result.reason,'checkmate');assert.equal(state.result.score,'0-1');assert.equal(state.moves.length,4);assert.equal(store.account(account.id).ratedGames,1)})));
 assert.equal(store.all('SELECT * FROM rating_events').length,12);
 const sorted=latencies.sort((a,b)=>a-b),pct=p=>Number(sorted[Math.ceil(sorted.length*p)-1].toFixed(2));
 console.log(JSON.stringify({status:'PASS',scope:'single-process loopback SQLite; no internet or production SLO claim',pairs:12,accounts:24,requests:latencies.length,completed:ids.length,ratings:12,elapsedMs:Number((performance.now()-starts).toFixed(2)),latencyMs:{p50:pct(.5),p95:pct(.95),p99:pct(.99),max:pct(1)}},null,2));
}finally{await new Promise(r=>server.close(r));store.close();rmSync(dir,{recursive:true,force:true})}
