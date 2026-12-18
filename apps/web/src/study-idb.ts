import {withProfileLock} from './profile-storage.ts';
import {append,createRecord,replay} from '../../../packages/chess-learn/src/p07-state.ts';
import type {Record,Event,Profile} from '../../../packages/chess-learn/src/p07-state.ts';
const DB='checkmate-atelier-p07',STORE='assessment',KEY='profile';
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('study_storage_blocked'));r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}});
type Ref={id:string;revision:number};
export const studyRef=(r:Record):Ref=>({id:r.profile.id,revision:r.events.length});
async function transaction<T>(mode:IDBTransactionMode,fn:(store:IDBObjectStore,r:Record|null)=>T):Promise<T>{return withProfileLock(async()=>{
 const db=await open();return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode,{durability:'strict'}),s=tx.objectStore(STORE),r=s.get(KEY);let result:T,failure:unknown;
  r.onsuccess=()=>{try{const raw=r.result===undefined?null:r.result as Record;if(raw)replay(raw);result=fn(s,raw)}catch(e){failure=e;tx.abort()}};
  tx.oncomplete=()=>{db.close();resolve(result!)};tx.onerror=tx.onabort=()=>{db.close();reject(failure??tx.error??Error('study_storage'))}
 })
})}
function check(r:Record|null,expected:Ref|null){if((r===null)!==(expected===null)||r&&expected&&(r.profile.id!==expected.id||r.events.length!==expected.revision))throw Error('study_storage_conflict')}
export const loadStudy=()=>transaction('readonly',(_s,r)=>r);
export const enrollStudy=(p:Profile)=>transaction('readwrite',(s,r)=>{check(r,null);const n=createRecord(p);s.put(n,KEY);return n});
export const commitStudy=(expected:Ref,e:Event)=>transaction('readwrite',(s,r)=>{check(r,expected);const n=append(r!,e);s.put(n,KEY);return n});
export const deleteStudy=(expected:Ref)=>transaction('readwrite',(s,r)=>{check(r,expected);s.delete(KEY);return null});
