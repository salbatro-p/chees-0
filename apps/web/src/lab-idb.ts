import {withProfileLock} from './profile-storage.ts';
import {change,decodeBook,emptyBook} from '../../../packages/chess-learn/src/p06-state.ts';
import type {Book,Event} from '../../../packages/chess-learn/src/p06-state.ts';
const DB='checkmate-atelier-p06',STORE='lab',KEY='book';
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('lab_blocked'));r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}});
export async function readLab():Promise<Book>{return withProfileLock(async()=>{const db=await open();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(KEY);let b=emptyBook(),failure:unknown;
 r.onsuccess=()=>{try{if(r.result!==undefined)b=decodeBook(r.result)}catch(e){failure=e;tx.abort()}};
 tx.oncomplete=()=>{db.close();resolve(b)};tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??Error('lab_read'))}
})})}
export async function commitLab(expected:number,e:Event):Promise<Book>{return withProfileLock(async()=>{const db=await open();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readwrite',{durability:'strict'}),s=tx.objectStore(STORE),r=s.get(KEY);let b=emptyBook(),failure:unknown;
 r.onsuccess=()=>{try{if(r.result!==undefined)b=decodeBook(r.result);if(b.revision!==expected)throw Error('lab_conflict');b=change(b,e);s.put(b,KEY)}catch(err){failure=err;tx.abort()}};
 tx.oncomplete=()=>{db.close();resolve(b)};tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??Error('lab_write'))}
})})}
