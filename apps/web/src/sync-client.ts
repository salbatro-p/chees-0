import {createBackup,parseBackup,canonical,MAX_BYTES,object} from './profile-codec.ts';
import type {Dataset,Backup} from './profile-codec.ts';
export type Pairing={account:string;token:string;key:string};
export type Box={version:1;iv:string;ciphertext:string};
export type Remote={revision:number;box:Box|null};
export function parsePairing(v:string):Pairing{
 const m=/^ca1\.([a-f0-9]{32})\.([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(v.trim());if(!m)throw Error('sync_invalid_pairing');
 return {account:m[1]!,token:m[2]!,key:m[3]!};
}
const hex=(s:string)=>Uint8Array.from(s.match(/../g)!.map(x=>parseInt(x,16)));
const b64=(b:Uint8Array)=>{let s='';for(let i=0;i<b.length;i+=24576)s+=btoa(String.fromCharCode(...b.subarray(i,i+24576)));return s};
const unb64=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const aad=(account:string)=>new TextEncoder().encode('checkmate-atelier-sync-v1:'+account);
const key=(p:Pairing)=>crypto.subtle.importKey('raw',hex(p.key),'AES-GCM',false,['encrypt','decrypt']);
export function validBox(v:unknown):v is Box{return object(v)&&Object.keys(v).length===3&&v.version===1&&typeof v.iv==='string'&&/^[A-Za-z0-9+/]{16}$/.test(v.iv)&&typeof v.ciphertext==='string'&&v.ciphertext.length>=24&&v.ciphertext.length<=Math.ceil((MAX_BYTES+2048)/3)*4&&v.ciphertext.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(v.ciphertext)}
export async function seal(pair:Pairing,data:Dataset):Promise<Box>{
 const backup=await createBackup(data,'portable'),iv=crypto.getRandomValues(new Uint8Array(12)),plain=new TextEncoder().encode(canonical(backup));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(pair.account),tagLength:128},await key(pair),plain);
 return {version:1,iv:b64(iv),ciphertext:b64(new Uint8Array(encrypted))}
}
export async function unseal(pair:Pairing,box:Box):Promise<Backup>{
 if(!validBox(box))throw Error('sync_invalid_ciphertext');
 let clear:ArrayBuffer;try{clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv),additionalData:aad(pair.account),tagLength:128},await key(pair),unb64(box.ciphertext))}catch{throw Error('sync_decryption_failed')}
 const b=await parseBackup(new TextDecoder('utf-8',{fatal:true}).decode(clear));if(b.scope!=='portable')throw Error('sync_private_scope');return b;
}
export type Plan='empty_remote'|'identical'|'upload'|'download'|'conflict';
export function plan(local:string,remote:string|null,base:string|null):Plan{
 if(remote===null)return 'empty_remote';
 if(local===remote)return 'identical';
 if(base===null)return 'conflict';
 if(remote===base)return 'upload';
 if(local===base)return 'download';
 return 'conflict';
}
async function req(p:Pairing,method:string,body?:unknown):Promise<unknown>{
 const path='/api/p08/accounts/'+p.account;
 const res=await fetch(path,{method,headers:{Authorization:'Bearer '+p.token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
 if(res.status===409)throw Error('sync_remote_conflict');
 if(res.status===401)throw Error('sync_unauthorized');
 if(!res.ok)throw Error('sync_server_'+res.status);
 return res.json();
}
export async function pull(p:Pairing):Promise<Remote>{
 const v=await req(p,'GET');if(!object(v)||!Number.isSafeInteger(v.revision)||Number(v.revision)<0||!(v.box===null&&v.revision===0||validBox(v.box)&&Number(v.revision)>0))throw Error('sync_invalid_response');
 return v as Remote;
}
export async function push(p:Pairing,expected:number,box:Box,operation=crypto.randomUUID()):Promise<number>{
 const v=await req(p,'PUT',{expected,operation,box});if(!object(v)||!Number.isSafeInteger(v.revision)||v.revision!==expected+1)throw Error('sync_invalid_response');return v.revision as number;
}
export async function eraseRemote(p:Pairing,expected:number){const v=await req(p,'DELETE',{expected});if(!object(v)||v.deleted!==true)throw Error('sync_invalid_response')}
