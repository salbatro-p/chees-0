import {decode} from '../../../packages/chess-domain/src/record.ts';
import type {Record as StudyRecord} from '../../../packages/chess-learn/src/p07-state.ts';

export const DOMAINS=['game','academy','notebook','lab','study'] as const;
export const PORTABLE=['game','academy','notebook','lab'] as const;
export type Domain=typeof DOMAINS[number];
export type Dataset=Partial<Record<Domain,unknown>>;
export type Scope='portable'|'full';
export const MAX_BYTES=32*1024*1024;
const enc=new TextEncoder();
const own=(o:object,k:string)=>Object.prototype.hasOwnProperty.call(o,k);
export function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype}
/** Canonical JSON for local content equality; no executable values, depth/size bounded. */
export function canonical(v:unknown,depth=0):string{
 if(depth>64)throw Error('backup_depth');
 if(v===null||typeof v==='boolean'||typeof v==='string')return JSON.stringify(v);
 if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(x=>canonical(x,depth+1)).join(',')+']';
 if(object(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k],depth+1)).join(',')+'}';
 throw Error('backup_invalid_json');
}
export const bytes=(s:string)=>enc.encode(s).byteLength;
export async function sha256(s:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('')}
export async function validateDataset(raw:unknown,scope:Scope):Promise<Dataset>{
 if(!object(raw))throw Error('backup_dataset');
 const keys=scope==='full'?DOMAINS:PORTABLE;
 if(Object.keys(raw).length!==keys.length||!keys.every(k=>own(raw,k)))throw Error('backup_domains');
 if(bytes(canonical(raw))>MAX_BYTES)throw Error('backup_size');
 for(const k of keys){const v=raw[k];if(v===null)continue;
  switch(k){case 'game':decode(v);break;case 'academy':(await import('../../../packages/chess-learn/src/record.ts')).decodeLearning(v);break;case 'notebook':(await import('../../../packages/chess-review/src/notebook.ts')).decodeBook(v);break;case 'lab':(await import('../../../packages/chess-learn/src/p06-state.ts')).decodeBook(v);break;case 'study':(await import('../../../packages/chess-learn/src/p07-state.ts')).replay(v as StudyRecord);break}
 }
 return raw;
}
export type Backup={format:'checkmate-atelier-backup';schema:1;scope:Scope;createdAt:number;digest:string;data:Dataset};
export async function createBackup(data:Dataset,scope:Scope,createdAt=Date.now()):Promise<Backup>{
 await validateDataset(data,scope);if(!Number.isSafeInteger(createdAt)||createdAt<0)throw Error('backup_date');
 return {format:'checkmate-atelier-backup',schema:1,scope,createdAt,digest:await sha256(canonical(data)),data};
}
export async function parseBackup(text:string):Promise<Backup>{
 if(bytes(text)>MAX_BYTES+1024)throw Error('backup_size');
 const x:unknown=JSON.parse(text);if(!object(x)||Object.keys(x).length!==6||x.format!=='checkmate-atelier-backup'||x.schema!==1||(x.scope!=='portable'&&x.scope!=='full')||!Number.isSafeInteger(x.createdAt)||Number(x.createdAt)<0||typeof x.digest!=='string'||!/^[a-f0-9]{64}$/.test(x.digest))throw Error('backup_version');
 const d=await validateDataset(x.data,x.scope);if(await sha256(canonical(d))!==x.digest)throw Error('backup_digest');
 return x as Backup;
}
export async function describe(data:Dataset){
 const out:{domain:Domain;count:number|null;detail?:string}[]=[];
 for(const k of DOMAINS){if(!own(data,k))continue;const v=data[k];if(v===null){out.push({domain:k,count:null});continue}
  if(k==='game'){const game=decode(v);out.push({domain:k,count:game.moves.length,...(game.moves.length?{detail:game.moves.at(-1)!.san}:{})});continue}
  const n=k==='academy'?(await import('../../../packages/chess-learn/src/record.ts')).decodeLearning(v).attempts.length:k==='notebook'?(await import('../../../packages/chess-review/src/notebook.ts')).decodeBook(v).entries.length:k==='lab'?(await import('../../../packages/chess-learn/src/p06-state.ts')).decodeBook(v).history.length:(await import('../../../packages/chess-learn/src/p07-state.ts')).replay(v as StudyRecord).assessments.filter(a=>a.completedAt!==null).length;out.push({domain:k,count:n})
 }
 return out;
}
