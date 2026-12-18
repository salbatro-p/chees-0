import {canonicalFen,readPosition,replayFen} from '../../chess-domain/src/rules.ts';
import {ENGINE_ID} from './types.ts';
import type {PV,SearchResult,Snapshot,Transport,TransportFactory} from './types.ts';
import {bestMove,readInfo,validatePV} from './parser.ts';
import type {RawPV} from './parser.ts';
export type SearchOptions=Readonly<{nodes:number;multiPV:number;signal?:AbortSignal;timeoutMs?:number;rootMoves?:readonly string[]}>;
/**
 * One UCI search at a time. Normal completion drains bestmove before reuse.
 * Cancellation/timeout/error hard-terminates the generation (no orphan messages
 * may enter a later search). No automatic fallback moves.
 */
export class UciSession{
 #transport:Transport|null=null;#busy=false;#gameId:string|null=null;#abort:AbortController|null=null;
 readonly #create:TransportFactory;
 constructor(create:TransportFactory){this.#create=create}
 get busy(){return this.#busy}
 cancel(){this.#abort?.abort();this.#drop()}
 close(){this.cancel()}
 #drop(){const t=this.#transport;this.#transport=null;this.#gameId=null;if(t){try{t.send('stop')}catch{}try{t.close()}catch{}}}
 async search(s:Snapshot,o:SearchOptions):Promise<SearchResult>{
  if(this.#busy)throw Error('engine_busy');
  if(!Number.isInteger(o.nodes)||o.nodes<1||o.nodes>500000||!Number.isInteger(o.multiPV)||o.multiPV<1||o.multiPV>4||!Number.isInteger(o.timeoutMs??15000)||(o.timeoutMs??15000)<20||(o.timeoutMs??15000)>60000)throw Error('invalid_search_budget');
  if(o.signal?.aborted)throw Error('engine_cancelled');
  // Clone before asynchronous boundaries. Verify the full position history as well as FEN.
  const snap=structuredClone(s);const fen=canonicalFen(snap.fen),initial=canonicalFen(snap.initialFen);
  const p=readPosition(fen);
  if(p.turn!==snap.turn||p.legal.map(m=>m.uci).sort().join()!==[...snap.legal].sort().join())throw Error('invalid_search_snapshot');
  // Full replay (including draw history) is supplied to UCI; no unchecked text commands.
  // replayFen checks that the history actually leads to the provided FEN.
  if(replayFen(initial,snap.history)!==fen)throw Error('history_position_mismatch');
  const rootMoves=o.rootMoves===undefined?undefined:[...o.rootMoves];
  if(rootMoves&&(!rootMoves.length||rootMoves.length>p.legal.length||new Set(rootMoves).size!==rootMoves.length||!rootMoves.every(u=>snap.legal.includes(u))))throw Error('invalid_root_moves');
  const start=performance.now();
  if(!p.legal.length)return {engine:ENGINE_ID,snapshot:snap,bestmove:null,lines:[],nodesBudget:o.nodes,elapsedMs:0};
  this.#busy=true;this.#abort=new AbortController();const signal=this.#abort.signal;
  const relay=()=>this.#abort?.abort();o.signal?.addEventListener('abort',relay,{once:true});
  const budget=o.timeoutMs??15000,deadline=start+budget;
  try{
   let t=this.#transport;
   if(!t){
    t=this.#create();this.#transport=t;
    let name='';
    await this.#wait(t,signal,deadline,['uci'],line=>{if(line.startsWith('id name '))name=line.slice(8);return line==='uciok'?true:undefined});
    if(name!=='Stockfish 19 Lite WASM')throw Error('unexpected_engine_identity: '+name);
    await this.#wait(t,signal,deadline,['setoption name Hash value 16','setoption name Threads value 1','setoption name UCI_LimitStrength value false','setoption name Skill Level value 20','isready'],line=>line==='readyok'?true:undefined);
   }
   if(this.#gameId!==snap.gameId){await this.#wait(t,signal,deadline,['ucinewgame','isready'],line=>line==='readyok'?true:undefined);this.#gameId=snap.gameId}
   // Clear search history so seeded policy is not affected by prior analysis or another game.
   await this.#wait(t,signal,deadline,['setoption name Clear Hash','setoption name MultiPV value '+o.multiPV,'isready'],line=>line==='readyok'?true:undefined);
   const frames=new Map<number,Map<number,RawPV>>();
   const position='position fen '+initial+(snap.history.length?' moves '+snap.history.join(' '):'');
   const best=await this.#wait(t,signal,deadline,[position,'go nodes '+o.nodes+(rootMoves?' searchmoves '+rootMoves.join(' '):'')],line=>{
    const m=bestMove(line);if(m!==undefined)return {move:m};
    const pv=readInfo(line);if(pv&&pv.rank<=o.multiPV){
     let f=frames.get(pv.depth);if(!f){f=new Map();frames.set(pv.depth,f)}
     f.set(pv.rank,pv);
    }
    return undefined;
   });
   if(!best.move||!snap.legal.includes(best.move)||(rootMoves&&!rootMoves.includes(best.move)))throw Error('illegal_engine_bestmove');
   const expected=Math.min(o.multiPV,rootMoves?.length??snap.legal.length);
   const complete=[...frames.values()].filter(f=>Array.from({length:expected},(_,i)=>f.has(i+1)).every(Boolean)).sort((a,b)=>b.get(1)!.depth-a.get(1)!.depth);
   const rows=complete[0]??[...frames.values()].filter(f=>f.has(1)).sort((a,b)=>b.get(1)!.depth-a.get(1)!.depth)[0];
   // Validate only the final frame, not every iterative-deepening info message on the UI thread.
   const lines:PV[]=rows?[...rows.values()].sort((a,b)=>a.rank-b.rank).flatMap(raw=>{
    const validated=validatePV(raw,fen);return validated&&(!rootMoves||rootMoves.includes(validated.uci[0]!))?[validated]:[];
   }):[];
   return {engine:ENGINE_ID,snapshot:snap,bestmove:best.move,lines,nodesBudget:o.nodes,elapsedMs:performance.now()-start};
  }catch(e){this.#drop();throw e}
  finally{o.signal?.removeEventListener('abort',relay);this.#abort=null;this.#busy=false}
 }
 #wait<T>(t:Transport,signal:AbortSignal,deadline:number,commands:readonly string[],parse:(line:string)=>T|undefined):Promise<T>{
  return new Promise((resolve,reject)=>{
   let unsub=()=>{},timer:ReturnType<typeof setTimeout>|undefined,done=false;
   const cleanup=()=>{unsub();if(timer!==undefined)clearTimeout(timer);signal.removeEventListener('abort',abort)};
   const finish=(error:Error|null,value?:T)=>{if(done)return;done=true;cleanup();error?reject(error):resolve(value as T)};
   const abort=()=>finish(Error('engine_cancelled'));
   if(signal.aborted||this.#transport!==t){abort();return}
   unsub=t.listen(data=>{if(done||this.#transport!==t)return;try{for(const line of data.split(/\r?\n/)){const v=parse(line.trim());if(v!==undefined){finish(null,v);break}}}catch(e){finish(e instanceof Error?e:Error(String(e)))}},e=>finish(e));
   signal.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>finish(Error('engine_timeout')),Math.max(0,deadline-performance.now()));
   try{for(const cmd of commands){if(done)break;t.send(cmd)}}catch(e){finish(e instanceof Error?e:Error(String(e)))}
  });
 }
}
