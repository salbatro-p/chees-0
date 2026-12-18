import {transition} from '../../../packages/chess-learn/src/state.ts';
import type {LearningState,Draft,Event,Transition} from '../../../packages/chess-learn/src/state.ts';
import {learningRef} from '../../../packages/chess-learn/src/record.ts';
import type {LearningStore} from './learning-idb.ts';
export class LearningController{
 #s:LearningState;#busy=false;readonly #store:LearningStore;readonly #now:()=>number;readonly #uuid:()=>string;
 constructor(s:LearningState,store:LearningStore,now:()=>number,uuid:()=>string){this.#s=s;this.#store=store;this.#now=now;this.#uuid=uuid}
 get state(){return this.#s}get busy(){return this.#busy}
 async act(draft:Draft,expectedRevision=this.#s.revision,id=this.#uuid()):Promise<Transition>{
  if(this.#busy)throw Error('learning_busy');this.#busy=true;
  try{
   const at=Math.max(this.#now(),this.#s.events.at(-1)?.at??this.#s.initial.createdAt);
   const result=transition(this.#s,{...draft,id,at,expectedRevision} as Event);
   if(!result.ok)return result;
   await this.#store.commit(learningRef(this.#s),result.state);this.#s=result.state;return result;
  }finally{this.#busy=false}
 }
}
