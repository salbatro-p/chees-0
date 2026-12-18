import data from '../data/items.json' with {type:'json'};
import {ACTIVE_IDS,active} from './graph.ts';
import type {Item,Partition} from './content-types.ts';
import {proveObjective} from './objectives.ts';
import {canonicalFen,INITIAL_FEN,replayFen} from '../../chess-domain/src/rules.ts';
import {fingerprint} from './fingerprint.ts';
export const BANK_VERSION=data.version;
const deepFreeze=<T>(v:T):T=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const value of Object.values(v))deepFreeze(value);Object.freeze(v)}return v};
export const ITEMS:readonly Item[]=deepFreeze(data.items as Item[]);
const byId=new Map(ITEMS.map(i=>[i.id,i]));
export function item(id:string):Item{const i=byId.get(id);if(!i)throw Error('unknown_item:'+id);return i}
export function validateBank(items:readonly Item[]=ITEMS):string[]{
 const errors:string[]=[],ids=new Set<string>(),families=new Map<string,Partition>(),keys=new Map<string,string>(),seeds=new Set<number>();
 for(const i of items){
  try{
   if(ids.has(i.id))errors.push('duplicate_id:'+i.id);ids.add(i.id);
   if(!active(i.skill)||i.version!==1||i.reviewStatus!=='machine-verified-candidate'||!['diagnostic','practice','transfer'].includes(i.partition))errors.push('invalid_metadata:'+i.id);
   if(families.has(i.family))errors.push('duplicate_family:'+i.family);
   families.set(i.family,i.partition);
   if(seeds.has(i.provenance.seed))errors.push('duplicate_seed:'+i.id);seeds.add(i.provenance.seed);
   if(canonicalFen(i.fen)!==i.fen)errors.push('noncanonical_fen:'+i.id);
   const key=fingerprint(i.fen);if(keys.has(key))errors.push('symmetry_duplicate:'+keys.get(key)+':'+i.id);keys.set(key,i.id);
   if(JSON.stringify(proveObjective(i.fen,i.goal))!==JSON.stringify(i.proof))errors.push('proof_mismatch:'+i.id);
   if(i.provenance.kind==='seeded-legal-game'&&(!i.provenance.history||replayFen(INITIAL_FEN,i.provenance.history)!==i.fen))errors.push('history_mismatch:'+i.id);
  }catch(e){errors.push('invalid_item:'+i.id+':'+String(e))}
 }
 for(const id of ACTIVE_IDS)for(const [p,n] of [['diagnostic',2],['practice',12],['transfer',5]] as const)if(items.filter(i=>i.skill===id&&i.partition===p).length!==n)errors.push('quota:'+id+':'+p);
 return errors;
}
