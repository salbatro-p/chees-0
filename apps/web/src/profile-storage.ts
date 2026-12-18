import {DOMAINS,PORTABLE,canonical,sha256,validateDataset} from './profile-codec.ts';
import type {Dataset,Domain,Scope,Backup} from './profile-codec.ts';
const LOCATIONS:Record<Domain,[string,string,string]>={
 game:['checkmate-atelier-p01','games','active'],academy:['checkmate-atelier-p03','learning','profile'],notebook:['checkmate-atelier-p04','notebook','book'],lab:['checkmate-atelier-p06','lab','book'],study:['checkmate-atelier-p07','assessment','profile']
};
const CONTROL=['checkmate-atelier-p08','control','state'] as const;
type Base={account:string;digest:string;revision:number};
type Journal={scope:Scope;target:Dataset;digest:string;epoch:number;base?:Base|null};
type Meta={schema:1;epoch:number;pending:Journal|null;base:Base|null};
const initial=():Meta=>({schema:1,epoch:0,pending:null,base:null});
let observedEpoch:number|undefined;
function open(name:string,store:string){return new Promise<IDBDatabase>((resolve,reject)=>{
 const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore(store);r.onerror=()=>reject(r.error??Error('profile_open'));r.onblocked=()=>reject(Error('profile_blocked'));r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)}
})}
async function readRaw(location:readonly [string,string,string]):Promise<unknown>{const [name,store,key]=location,db=await open(name,store);return new Promise((resolve,reject)=>{
 const tx=db.transaction(store,'readonly'),r=tx.objectStore(store).get(key);let out:unknown=null;
 r.onsuccess=()=>{out=r.result??null};tx.oncomplete=()=>{db.close();resolve(out)};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error??Error('profile_read'))}
})}
async function writeRaw(location:readonly [string,string,string],value:unknown):Promise<void>{const [name,store,key]=location,db=await open(name,store);return new Promise((resolve,reject)=>{
 const tx=db.transaction(store,'readwrite',{durability:'strict'}),s=tx.objectStore(store);let failure:unknown;
 tx.oncomplete=()=>{db.close();resolve()};tx.onabort=tx.onerror=()=>{db.close();reject(failure??tx.error??Error('profile_write'))};
 try{if(value===null)s.delete(key);else s.put(value,key)}catch(e){failure=e;tx.abort()}
})}
const validBase=(b:unknown):b is Base=>!!b&&typeof b==='object'&&typeof (b as Base).account==='string'&&/^[a-f0-9]{32}$/.test((b as Base).account)&&/^[a-f0-9]{64}$/.test((b as Base).digest)&&Number.isSafeInteger((b as Base).revision)&&(b as Base).revision>=0;
async function meta():Promise<Meta>{const r=await readRaw(CONTROL);if(r===null)return initial();const m=r as Meta;
 if(m.schema!==1||!Number.isSafeInteger(m.epoch)||m.epoch<0||!(m.base===null||validBase(m.base))||!(m.pending===null||m.pending&&m.pending.epoch===m.epoch+1&&typeof m.pending.digest==='string'&&/^[a-f0-9]{64}$/.test(m.pending.digest)&&['portable','full'].includes(m.pending.scope)&&(m.pending.base===undefined||m.pending.base===null||validBase(m.pending.base))))throw Error('profile_control_corrupt');
 return m;
}
async function rollForward(m:Meta){const p=m.pending;if(!p)return m;await validateDataset(p.target,p.scope);if(await sha256(canonical(p.target))!==p.digest)throw Error('profile_journal_corrupt');
 for(const k of p.scope==='full'?DOMAINS:PORTABLE){await writeRaw(LOCATIONS[k],p.target[k])}
 const n:Meta={schema:1,epoch:p.epoch,pending:null,base:p.base===undefined?m.base:p.base};await writeRaw(CONTROL,n);return n;
}
async function lock<T>(action:(m:Meta)=>Promise<T>):Promise<T>{
 if(!navigator.locks)throw Error('profile_lock_unsupported');
 return navigator.locks.request('checkmate-atelier-profile-v1',{mode:'exclusive'},async()=>{
  const m=await rollForward(await meta());if(observedEpoch===undefined)observedEpoch=m.epoch;
  if(m.epoch!==observedEpoch)throw Error('profile_reload_required');
  return action(m)
 });
}
/** Every P01–P07 store operation participates in one origin-wide recovery barrier. */
export const withProfileLock=<T>(action:()=>Promise<T>)=>lock(()=>action());
async function collect(scope:Scope):Promise<Dataset>{const d:Dataset={};for(const k of scope==='full'?DOMAINS:PORTABLE)d[k]=await readRaw(LOCATIONS[k]);return d}
export async function capture(scope:Scope){return lock(async m=>{const data=await collect(scope);await validateDataset(data,scope);return {data,digest:await sha256(canonical(data)),base:m.base}})}
export async function fingerprintRaw(scope:Scope){return lock(async()=>sha256(canonical(await collect(scope))))}
export async function rawSalvage(){return lock(async()=>({format:'checkmate-atelier-salvage-not-importable',data:await collect('full')}))}
export async function restoreBackup(backup:Backup,expectedDigest:string,base?:Base|null){
 return lock(async m=>{
  await validateDataset(backup.data,backup.scope);if(await sha256(canonical(backup.data))!==backup.digest)throw Error('backup_digest');
  const old=await collect(backup.scope);if(await sha256(canonical(old))!==expectedDigest)throw Error('profile_snapshot_changed');
  const pending:Journal={scope:backup.scope,target:backup.data,digest:backup.digest,epoch:m.epoch+1,...(base===undefined?{}:{base})};
  await writeRaw(CONTROL,{...m,pending});await rollForward({...m,pending})
 })
}
/** Deletion is also journaled; existing cache objects become stale on completion. */
export async function deleteProfile(expectedDigest:string){return lock(async m=>{
 const old=await collect('full');if(await sha256(canonical(old))!==expectedDigest)throw Error('profile_snapshot_changed');
 const target=Object.fromEntries(DOMAINS.map(k=>[k,null]));const pending:Journal={scope:'full',target,digest:await sha256(canonical(target)),epoch:m.epoch+1,base:null};
 await writeRaw(CONTROL,{...m,pending});await rollForward({...m,pending})
})}
export async function setSyncBase(base:Base){if(!validBase(base))throw Error('profile_base');return lock(m=>writeRaw(CONTROL,{...m,base}))}
