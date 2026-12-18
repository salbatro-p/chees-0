import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame} from '../../../packages/chess-domain/src/game.ts';
import type {Game} from '../../../packages/chess-domain/src/game.ts';
import {decode,encode,ref} from '../../../packages/chess-domain/src/record.ts';
import type {GameStore,Ref,Envelope} from '../../../packages/chess-domain/src/record.ts';
import {parseUci,INITIAL_FEN} from '../../../packages/chess-domain/src/rules.ts';
import {GameController} from '../src/controller.ts';
class Store implements GameStore{
 envelope:Envelope|null=null;fail=false;
 async load(){return this.envelope?decode(this.envelope):null}
 async commit(expected:Ref|null,g:Game){
  if(this.fail)throw new Error('simulated storage failure');
  const old=await this.load();assert.deepEqual(expected,old?ref(old):null);
  this.envelope=encode(g)
 }
}
test('controller saves before publish, rollback on disk error and reload identical',async()=>{
 let now=0,n=0;const initial=createGame('local'),store=new Store();await store.commit(null,initial);
 const controller=new GameController(initial,store,()=>now,()=>String(++n));
 store.fail=true;await assert.rejects(()=>controller.act({type:'move',actor:'w',intent:parseUci('e2e4')}));assert.deepEqual(controller.game,initial);
 assert.deepEqual(await store.load(),initial);
 store.fail=false;const r=await controller.act({type:'move',actor:'w',intent:parseUci('e2e4')});assert(r.ok);assert.deepEqual(await store.load(),controller.game);
});
test('fake clock rejects stale/illegal without granting increment and restoration pauses',async()=>{
 let now=0,n=0;const init=createGame('time',INITIAL_FEN,{initialMs:10_000,incrementMs:1000}),s=new Store();await s.commit(null,init);
 const c=new GameController(init,s,()=>now,()=>String(++n));await c.act({type:'resume'});now=1200;
 const prior=c.game.revision;assert.equal((await c.act({type:'move',actor:'w',intent:parseUci('e2e5')})).ok,false);
 now=1700;await c.act({type:'move',actor:'w',intent:parseUci('e2e4')},prior);assert.equal(c.game.remaining.w,9300);
 const g=(await s.load())!,restored=new GameController(g,s,()=>now,()=>String(++n));now+=500;
 await restored.act({type:'recover_pause'});assert.equal(restored.game.status,'paused');assert.equal(restored.game.remaining.b,10_000);
});
