import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {mkdirSync,chmodSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
const hash=s=>createHash('sha256').update(s).digest('hex');
export const accountPattern=/^[a-f0-9]{32}$/;
export const tokenPattern=/^[a-f0-9]{64}$/;
export const MAX_BOX=Math.ceil((32*1024*1024+2048)/3)*4;
const operationPattern=/^[a-f0-9-]{36}$/;
export function validBox(b){return b!==null&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===3&&b.version===1&&typeof b.iv==='string'&&/^[A-Za-z0-9+/]{16}$/.test(b.iv)&&typeof b.ciphertext==='string'&&b.ciphertext.length>=24&&b.ciphertext.length<=MAX_BOX&&b.ciphertext.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(b.ciphertext)}
export class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
export function openStore(path){
 if(path!==':memory:'){path=resolve(path);mkdirSync(dirname(path),{recursive:true,mode:0o700});}
 const db=new DatabaseSync(path,{timeout:5000});
 if(path!==':memory:')chmodSync(path,0o600);
 db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, token_hash TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, box TEXT, operation TEXT, request_hash TEXT) STRICT;');
 const find=db.prepare('SELECT * FROM accounts WHERE id=?');
 const authenticate=(id,token)=>{
  if(!accountPattern.test(id)||typeof token!=='string'||!tokenPattern.test(token))throw new ApiError(401,'unauthorized');
  const r=find.get(id),h=hash(token),stored=r?.token_hash??'0'.repeat(64);
  if(!timingSafeEqual(Buffer.from(stored,'hex'),Buffer.from(h,'hex'))||!r)throw new ApiError(401,'unauthorized');return r;
 };
 function transaction(action){db.exec('BEGIN IMMEDIATE');try{const result=action();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}
 return {
  create(){const id=randomBytes(16).toString('hex'),token=randomBytes(32).toString('hex'),key=randomBytes(32).toString('hex');db.prepare('INSERT INTO accounts(id,token_hash) VALUES (?,?)').run(id,hash(token));return {id,code:'ca1.'+id+'.'+token+'.'+key}},
  get(id,token){const r=authenticate(id,token);return {revision:r.revision,box:r.box===null?null:JSON.parse(r.box)}},
  put(id,token,body){return transaction(()=>{
   const row=authenticate(id,token);
   if(!body||Object.keys(body).length!==3||!Number.isSafeInteger(body.expected)||body.expected<0||typeof body.operation!=='string'||!operationPattern.test(body.operation)||!validBox(body.box))throw new ApiError(400,'invalid_request');
   const box=JSON.stringify({version:1,iv:body.box.iv,ciphertext:body.box.ciphertext}),h=hash(String(body.expected)+':'+box);
   if(row.operation===body.operation){if(row.request_hash!==h)throw new ApiError(409,'operation_reuse');return {revision:row.revision}}
   if(row.revision!==body.expected)throw new ApiError(409,'revision_conflict');
   if(row.revision>=Number.MAX_SAFE_INTEGER-1)throw new ApiError(409,'revision_capacity');
   const next=row.revision+1;db.prepare('UPDATE accounts SET revision=?,box=?,operation=?,request_hash=? WHERE id=?').run(next,box,body.operation,h,id);return {revision:next}
  })},
  erase(id,token,body){const result=transaction(()=>{const row=authenticate(id,token);if(!body||Object.keys(body).length!==1||!Number.isSafeInteger(body.expected)||body.expected!==row.revision)throw new ApiError(409,'revision_conflict');db.prepare('DELETE FROM accounts WHERE id=?').run(id);return {deleted:true}});db.exec('PRAGMA wal_checkpoint(TRUNCATE)');return result},
  close(){db.close()}
 };
}
