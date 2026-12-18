import {withProfileLock} from './profile-storage.ts';
import { decode, encode, storedRef } from '../../../packages/chess-domain/src/record.ts';
import type { GameStore, Ref } from '../../../packages/chess-domain/src/record.ts';
import type { Game } from '../../../packages/chess-domain/src/game.ts';
const DB='checkmate-atelier-p01',STORE='games',KEY='active';
function open():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE);
  request.onerror=()=>reject(request.error??new Error('storage_open'));
  request.onblocked=()=>reject(new Error('storage_blocked'));
  request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result)};
 });
}
/** Single-record transactional CAS. Refuse corrupt or conflicting records; explicit reset only. */
export class IndexedGameStore implements GameStore{
 async load():Promise<Game|null>{return withProfileLock(async()=>{
  const db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).get(KEY);
   let result:Game|null=null;
   request.onsuccess=()=>{try{result=request.result===undefined?null:decode(request.result)}catch(e){reject(e);tx.abort()}};
   tx.oncomplete=()=>{db.close();resolve(result)};
   tx.onabort=tx.onerror=()=>{db.close();reject(tx.error??new Error('storage_read'))};
  });
 })}
 async commit(expected:Ref|null,game:Game):Promise<void>{return withProfileLock(async()=>{
  const envelope=encode(game),db=await open();
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite',{durability:'strict'}),store=tx.objectStore(STORE),get=store.get(KEY);
   let failure:unknown;
   get.onsuccess=()=>{
    try{
     const old=get.result===undefined?null:storedRef(get.result);
     if((expected===null)!==(old===null)||(expected&&old&&(expected.id!==old.id||expected.revision!==old.revision)))throw new Error('storage_conflict');
     store.put(envelope,KEY);
    }catch(e){failure=e;tx.abort()}
   };
   tx.oncomplete=()=>{db.close();resolve()};
   tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??new Error('storage_write'))};
  });
 })}
 async discardCorrupt():Promise<void>{return withProfileLock(async()=>{
  const db=await open();
  return new Promise((resolve,reject)=>{
   const t=db.transaction(STORE,'readwrite',{durability:'strict'});t.objectStore(STORE).delete(KEY);
   t.oncomplete=()=>{db.close();resolve()};t.onabort=t.onerror=()=>{db.close();reject(t.error??new Error('storage_discard'))};
  });
 })}
}
