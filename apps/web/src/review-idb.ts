import {withProfileLock} from './profile-storage.ts';
import {decodeBook,encodeBook,emptyBook,change} from '../../../packages/chess-review/src/notebook.ts';
import type {Action,Book} from '../../../packages/chess-review/src/notebook.ts';
const DB='checkmate-atelier-p04',STORE='notebook',KEY='book';
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('notebook_blocked'));r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}});
export async function readBook():Promise<Book>{return withProfileLock(async()=>{const db=await open();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),r=tx.objectStore(STORE).get(KEY);let b=emptyBook(),failure:unknown;
 r.onsuccess=()=>{try{if(r.result!==undefined)b=decodeBook(r.result)}catch(e){failure=e;tx.abort()}};
 tx.oncomplete=()=>{db.close();resolve(b)};tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??Error('notebook_read'))};
})})}
export async function commitBook(expected:number,a:Action):Promise<Book>{return withProfileLock(async()=>{const db=await open();return new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readwrite',{durability:'strict'}),store=tx.objectStore(STORE),r=store.get(KEY);let b=emptyBook(),failure:unknown;
 r.onsuccess=()=>{try{if(r.result!==undefined)b=decodeBook(r.result);if(b.revision!==expected)throw Error('notebook_conflict');b=change(b,a);store.put(encodeBook(b),KEY)}catch(e){failure=e;tx.abort()}};
 tx.oncomplete=()=>{db.close();resolve(b)};tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??Error('notebook_write'))};
})})}
