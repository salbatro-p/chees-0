import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ArenaStore } from './store.mjs';
import { arenaServer } from './server.mjs';
function setup(t,file=':memory:'){
 let now=1_000_000;const s=new ArenaStore(file,()=>now);t.after(()=>{try{s.close()}catch{}});
 const a=s.createAccount('Ivory'),b=s.createAccount('Onyx'),c=s.createAccount('Observer');
 const make=(mode='competitive',preset='5+3')=>{const r=s.create(a.id,{mode,preset,op:randomUUID()});assert.equal(r.status,201);const id=r.body.state.id;const j=s.join(b.id,{code:id});assert.equal(j.status,200);return id};
 const cmd=(id,player,action,revision=s.read(player.id,id).body.state.revision,op=randomUUID())=>s.command(player.id,id,{op,revision,action});
 const move=(id,player,uci)=>cmd(id,player,{type:'move',uci});
 return {s,a,b,c,make,cmd,move,advance:ms=>now+=ms,get now(){return now}};
}
test('authenticated invite, self-join denied, distinct colors, active match exclusivity and idempotent create/join',t=>{
 const {s,a,b,c}=setup(t),body={mode:'casual',preset:'3+2',op:randomUUID()},created=s.create(a.id,body),id=created.body.state.id;
 assert.equal(s.auth('Bearer '+a.credential),a.id);assert.equal(s.auth('Bearer '+a.id+'.'+'0'.repeat(64)),null);
 assert.equal(s.create(a.id,body).body.duplicate,true);assert.equal(s.create(a.id,{...body,preset:'5+3'}).body.error,'operation_conflict');
 assert.equal(s.join(a.id,{code:id}).body.error,'self_join');assert.equal(s.read(c.id,id).status,404);
 assert.equal(s.create(a.id,{...body,op:randomUUID()}).body.error,'active_match_exists');
 const joined=s.join(b.id,{code:id});assert.equal(joined.body.state.ownColor,'b');assert.equal(joined.body.state.revision,1);
 assert.equal(s.join(b.id,{code:id}).body.duplicate,true);assert.equal(s.join(c.id,{code:id}).status,404);
 assert.equal(s.read(a.id,id).body.state.ownColor,'w');assert.equal(s.me(b.id).body.current.id,id);
});
test('forged actor, elapsed, FEN, source and injected result rejected; stale, illegal, wrong turn and third party rejected',t=>{
 const {s,a,b,c,make,cmd}=setup(t),id=make();
 const base={op:randomUUID(),revision:1,action:{type:'move',uci:'e2e4'}};
 for(const payload of [{...base,actor:'b'},{...base,elapsedMs:0},{...base,fen:'fake'},{...base,action:{...base.action,source:'engine'}},{...base,action:{...base.action,actor:'b'}},{...base,action:{type:'settle',score:'1-0'}},{...base,action:{type:'import_result',score:'1-0'}},{...base,action:{type:'pause'}}])assert.equal(s.command(a.id,id,payload).status,400);
 assert.equal(s.command(c.id,id,base).status,404);assert.equal(cmd(id,b,{type:'move',uci:'e7e5'}).body.error,'wrong_turn');
 assert.equal(cmd(id,a,{type:'move',uci:'e2e5'}).body.error,'illegal_move');
 assert.equal(cmd(id,a,{type:'move',uci:'e2e4'},0).body.error,'stale_revision');
 assert.equal(s.read(a.id,id).body.state.revision,1);
 assert.equal(s.command(a.id,id,base).status,200);assert.equal(s.command(a.id,id,base).body.duplicate,true);
 assert.equal(s.command(a.id,id,{...base,action:{type:'move',uci:'d2d4'}}).body.error,'operation_conflict');
 assert.equal(s.read(b.id,id).body.state.moves.length,1);
});
test('server elapsed only, increment, no pause on disconnect, exact deadline before move, rating once',t=>{
 const {s,a,b,make,advance,cmd}=setup(t),id=make('competitive','3+2');
 advance(1250);let r=cmd(id,a,{type:'move',uci:'e2e4'});assert.equal(r.body.state.clock.w,180750);
 advance(5000);assert.equal(s.read(b.id,id).body.state.clock.b,175000);
 advance(175000);r=cmd(id,b,{type:'move',uci:'e7e5'},2);assert.equal(r.status,409);assert.equal(r.body.state.phase,'ended');assert.equal(r.body.state.result.score,'1-0');assert.equal(r.body.state.result.reason,'flag');
 assert.equal(s.account(a.id).rating,1212);assert.equal(s.account(b.id).rating,1188);s.sweep();s.read(a.id,id);assert.equal(s.account(a.id).ratedGames,1);
});
test('real checkmate and human-only competitive rating; casual no updates',t=>{
 const {s,a,b,make,move}=setup(t);
 for(const mode of ['casual','competitive']){
  const id=make(mode);for(const [p,u] of [[a,'f2f3'],[b,'e7e5'],[a,'g2g4'],[b,'d8h4']])assert.equal(move(id,p,u).status,200);
  const r=s.read(a.id,id).body.state;assert.equal(r.result.reason,'checkmate');assert.equal(r.result.score,'0-1');assert.equal(r.rating!==null,mode==='competitive');
  assert.equal(s.account(a.id).ratedGames,mode==='competitive'?1:0);
 }
 assert.equal(s.account(a.id).rating,1188);assert.equal(s.account(b.id).rating,1212);
});
test('castling, en passant, promotion and legal claims requested through actual standard game',t=>{
 const {s,a,b,make,move,cmd}=setup(t);const id=make('casual');
 for(const [p,u] of [[a,'e2e4'],[b,'a7a6'],[a,'e4e5'],[b,'d7d5'],[a,'e5d6'],[b,'g8f6'],[a,'g1f3'],[b,'e7e6'],[a,'f1e2'],[b,'f8e7'],[a,'e1g1']])assert.equal(move(id,p,u).status,200,u);
 assert.equal(s.read(a.id,id).body.state.moves.at(-1).san,'O-O');
 assert.equal(cmd(id,b,{type:'claim',basis:'threefold'}).body.error,'invalid_claim');
 const resignation=cmd(id,a,{type:'resign'});assert.equal(resignation.status,200);
 if(resignation.body.state.phase==='adjudication'){assert.equal(s.voidAdjudication(id,'Unresolved proof: void without rating').phase,'void');assert.equal(s.account(a.id).ratedGames,0)}
 const pId=make('casual');
 for(const [p,u] of [[a,'a2a4'],[b,'h7h5'],[a,'a4a5'],[b,'h5h4'],[a,'a5a6'],[b,'h4h3'],[a,'a6b7'],[b,'h3g2']])assert.equal(move(pId,p,u).status,200,u);
 assert.equal(move(pId,a,'b7a8').body.error,'promotion_required');assert.equal(move(pId,a,'b7a8n').status,200);
 assert.match(s.read(a.id,pId).body.state.moves.at(-1).san,/=N/);
});
test('threefold claim validated by replay; prospective claim supported',t=>{
 const {s,a,b,make,move,cmd}=setup(t),id=make('casual');
 for(const [p,u] of [[a,'g1f3'],[b,'g8f6'],[a,'f3g1'],[b,'f6g8'],[a,'g1f3'],[b,'g8f6'],[a,'f3g1']])assert.equal(move(id,p,u).status,200);
 assert.equal(cmd(id,b,{type:'claim',basis:'threefold',uci:'f6g8'}).body.state.result.reason,'threefold_claim');
});
test('draw offer acceptance restricted to opponent, private report, operator review and single appeal',t=>{
 const {s,a,b,c,make,cmd}=setup(t),id=make('casual');
 assert.equal(cmd(id,a,{type:'offer'}).status,200);assert.equal(cmd(id,a,{type:'answer',accept:true}).body.error,'wrong_actor');
 assert.equal(cmd(id,b,{type:'answer',accept:true}).body.state.result.reason,'agreement');
 const r=s.report(a.id,id,{category:'assistance',details:'Suspicion, requires human review'});assert.equal(r.status,201);
 assert.equal(s.report(a.id,id,{category:'other',details:'duplicate'}).status,409);
 assert.equal(s.report(c.id,id,{category:'other',details:'not member'}).status,404);
 assert.equal(s.read(b.id,id).body.state.report,null);
 assert.equal(s.appeal(a.id,id,{details:'Before review'}).status,409);
 assert.equal(s.review(r.body.reportId,'Insufficient evidence').state,'reviewed');
 assert.equal(s.appeal(a.id,id,{details:'Please reconsider move evidence'}).status,200);
 assert.equal(s.review(r.body.reportId,'Independent follow-up complete').state,'closed');
 assert.equal(s.appeal(a.id,id,{details:'Again'}).status,409);assert.equal(s.account(a.id).rating,1200);
 assert.equal(s.all('SELECT * FROM moderation_audit').length,4);
});
test('waiting cancellation is idempotent and frees player',t=>{
 const {s,a,b,cmd,make}=setup(t),id=s.create(a.id,{mode:'casual',preset:'3+2',op:randomUUID()}).body.state.id;
 const key=randomUUID();assert.equal(cmd(id,a,{type:'cancel'},0,key).body.state.phase,'cancelled');assert.equal(cmd(id,a,{type:'cancel'},0,key).body.duplicate,true);
 assert.equal(s.join(b.id,{code:id}).status,404);assert.ok(make());
});
test('SQLite process reopen preserves revision and charges elapsed downtime; backwards wall clock fails closed',t=>{
 const dir=mkdtempSync(join(tmpdir(),'arena-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'arena.sqlite');let now=1000000,s=new ArenaStore(file,()=>now);
 const a=s.createAccount('Ivory'),b=s.createAccount('Onyx'),id=s.create(a.id,{mode:'competitive',preset:'3+2',op:randomUUID()}).body.state.id;
 s.join(b.id,{code:id});now+=1000;s.command(a.id,id,{op:randomUUID(),revision:1,action:{type:'move',uci:'e2e4'}});s.close();
 s=new ArenaStore(file,()=>now-10000);assert.throws(()=>s.read(b.id,id),/server_clock_regression/);s.close();
 now+=8000;s=new ArenaStore(file,()=>now);assert.equal(s.read(b.id,id).body.state.clock.b,172000);assert.equal(s.read(b.id,id).body.state.moves[0].uci,'e2e4');
 now+=172000;s.sweep();assert.equal(s.read(a.id,id).body.state.result.reason,'flag');assert.equal(s.account(a.id).ratedGames,1);s.close();
 s=new ArenaStore(file,()=>now);s.sweep();assert.equal(s.account(a.id).ratedGames,1);s.close();
});
test('actual HTTP origin/auth/body constraints, isolated static runtime and forbidden APIs',async t=>{
 const {s,a}=setup(t),server=arenaServer(s);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port,auth={Authorization:'Bearer '+a.credential};
 assert.equal((await fetch(base+'/api/p09/me')).status,401);
 assert.equal((await fetch(base+'/api/p09/me',{headers:auth})).status,200);
 assert.equal((await fetch(base+'/api/p09/me',{headers:{...auth,Origin:'https://evil.example'}})).status,403);
 assert.equal((await fetch(base+'/api/p09/matches',{method:'POST',headers:auth,body:'{}'})).status,415);
 assert.equal((await fetch(base+'/api/p09/matches',{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:' '.repeat(9000)})).status,413);
 for(const route of ['/api/p09/analysis','/api/p09/engine','/api/p09/admin','/engine/stockfish.js','/sw.js','/src/main.tsx','/api/sync','/art/sound/move.wav'])assert.equal((await fetch(base+route,{headers:auth})).status,404,route);
});
