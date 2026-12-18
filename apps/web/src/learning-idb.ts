import {withProfileLock} from './profile-storage.ts';
import {decodeLearning,encodeLearning,storedLearningRef} from '../../../packages/chess-learn/src/record.ts';
import type {LearningRef} from '../../../packages/chess-learn/src/record.ts';
import type {LearningState} from '../../../packages/chess-learn/src/state.ts';
const DB='checkmate-atelier-p03',STORE='learning',KEY='profile';
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);
 r.onerror=()=>reject(r.error??Error('learning_storage_open'));r.onblocked=()=>reject(Error('learning_storage_blocked'));
 r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
})}
export interface LearningStore{load():Promise<LearningState|null>;commit(expected:LearningRef|null,s:LearningState):Promise<void>}
export class IndexedLearningStore implements LearningStore{
 async load():Promise<LearningState|null>{return withProfileLock(async()=>{
  const db=await open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(KEY);let s:LearningState|null=null,failure:unknown;
   r.onsuccess=()=>{try{s=r.result===undefined?null:decodeLearning(r.result)}catch(e){failure=e;tx.abort()}};
   tx.oncomplete=()=>{db.close();resolve(s)};tx.onerror=tx.onabort=()=>{db.close();reject(failure??tx.error??Error('learning_storage_read'))};
  });
 })}
 async commit(expected:LearningRef|null,s:LearningState):Promise<void>{return withProfileLock(async()=>{
  const encoded=encodeLearning(s),db=await open();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite',{durability:'strict'}),store=tx.objectStore(STORE),r=store.get(KEY);let failure:unknown;
   r.onsuccess=()=>{try{
    const old=r.result===undefined?null:storedLearningRef(r.result);
    if((old===null)!==(expected===null)||(old&&expected&&(old.id!==expected.id||old.revision!==expected.revision)))throw Error('learning_storage_conflict');
    store.put(encoded,KEY)
   }catch(e){failure=e;tx.abort()}};
   tx.oncomplete=()=>{db.close();resolve()};tx.onerror=tx.onabort=()=>{db.close();reject(failure??tx.error??Error('learning_storage_write'))};
  });
 })}
}
