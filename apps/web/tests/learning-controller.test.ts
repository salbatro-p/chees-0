import assert from 'node:assert/strict';
import {test} from 'node:test';
import {LearningController} from '../src/learning-controller.ts';
import type {LearningStore} from '../src/learning-idb.ts';
import {createLearning} from '../../../packages/chess-learn/src/state.ts';
import type {LearningState} from '../../../packages/chess-learn/src/state.ts';
import type {LearningRef} from '../../../packages/chess-learn/src/record.ts';
import {ITEMS} from '../../../packages/chess-learn/src/content.ts';
class Memory implements LearningStore{
 value:LearningState;fail=false;constructor(s:LearningState){this.value=s}
 async load(){return this.value}
 async commit(expected:LearningRef|null,s:LearningState){if(this.fail||expected?.revision!==this.value.revision)throw Error('write_conflict');this.value=s}
}
test('learning controller publishes only after transaction; conflict does not create evidence',async()=>{
 const s=createLearning('u',1000),mem=new Memory(s);let n=0;const id=()=>String(++n),a=new LearningController(s,mem,()=>1000,id),b=new LearningController(s,mem,()=>1000,id),i=ITEMS.find(i=>i.partition==='practice')!;
 mem.fail=true;await assert.rejects(a.act({type:'start',itemId:i.id,purpose:'practice',attemptId:'a'}),/write_conflict/);assert.equal(a.state.revision,0);mem.fail=false;
 assert((await a.act({type:'start',itemId:i.id,purpose:'practice',attemptId:'a'})).ok);
 await assert.rejects(b.act({type:'start',itemId:i.id,purpose:'practice',attemptId:'b'}),/write_conflict/);assert.equal(b.state.revision,0);assert.equal(mem.value.active?.id,'a');
});
