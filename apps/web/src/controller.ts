import { dispatch, projectedClock } from '../../../packages/chess-domain/src/game.ts';
import type { Game, Command, Dispatch } from '../../../packages/chess-domain/src/game.ts';
import { ref } from '../../../packages/chess-domain/src/record.ts';
import type { GameStore } from '../../../packages/chess-domain/src/record.ts';
import { TurnAnchor } from '../../../packages/chess-domain/src/clock.ts';
export type DraftCommand=Command extends infer C ? C extends Command ? Omit<C,'id'|'expectedRevision'> : never : never;
/** Serializes UI actions. Publish only after the transactional write succeeds. */
export class GameController{
 #game:Game;
 #busy=false;
 readonly #store:GameStore;readonly #anchor:TurnAnchor;readonly #uuid:()=>string;
 constructor(game:Game,store:GameStore,now:()=>number,uuid:()=>string){
  this.#game=game;this.#store=store;this.#anchor=new TurnAnchor(now);this.#uuid=uuid;
 }
 get game(){return this.#game}
 get busy(){return this.#busy}
 clock(){return projectedClock(this.#game,this.#anchor.elapsed())}
 async act(draft:DraftCommand,expectedRevision=this.#game.revision):Promise<Dispatch>{
  if(this.#busy)throw new Error('commit_busy');
  this.#busy=true;
  try{
   const instant=this.#anchor.now();
   const command={...draft,id:this.#uuid(),expectedRevision} as Command;
   const outcome=dispatch(this.#game,command,draft.type==='recover_pause'?0:this.#anchor.elapsed(instant));
   if(!outcome.ok)return outcome;
   await this.#store.commit(ref(this.#game),outcome.game);
   this.#game=outcome.game;this.#anchor.set(instant);
   return outcome;
  }finally{this.#busy=false}
 }
 async replace(game:Game):Promise<void>{
  if(this.#busy)throw new Error('commit_busy');
  this.#busy=true;
  try{await this.#store.commit(ref(this.#game),game);this.#game=game;this.#anchor.reset()}
  finally{this.#busy=false}
 }
}
