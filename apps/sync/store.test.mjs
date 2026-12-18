import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {openStore} from './store.mjs';
import {makeServer} from './server.mjs';
const split=code=>{const [,id,token,key]=code.split('.');return {id,token,key}};
const box=()=>({version:1,iv:randomBytes(12).toString('base64'),ciphertext:randomBytes(24).toString('base64')});
const failure=(code)=>e=>e.status===code;
test('SQLite durable token auth, exact retry across restart, stale CAS, operation reuse and deletion',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'atelier-sync-test-')),path=join(dir,'test.sqlite');let s=openStore(path);
 try{
  const a=split(s.create().code),b=split(s.create().code);assert.deepEqual(s.get(a.id,a.token),{revision:0,box:null});assert.throws(()=>s.get(a.id,b.token),failure(401));
  const body={expected:0,operation:randomUUID(),box:box()};assert.deepEqual(s.put(a.id,a.token,body),{revision:1});assert.deepEqual(s.put(a.id,a.token,body),{revision:1});
  assert.throws(()=>s.put(a.id,a.token,{...body,box:box()}),failure(409));assert.throws(()=>s.put(a.id,a.token,{...body,operation:randomUUID()}),failure(409));
  s.close();s=openStore(path);assert.deepEqual(s.get(a.id,a.token),{revision:1,box:body.box});assert.deepEqual(s.put(a.id,a.token,body),{revision:1});
  assert.deepEqual(s.put(a.id,a.token,{expected:1,operation:randomUUID(),box:box()}),{revision:2});
  assert.throws(()=>s.erase(a.id,a.token,{expected:1}),failure(409));assert.deepEqual(s.erase(a.id,a.token,{expected:2}),{deleted:true});assert.throws(()=>s.get(a.id,a.token),failure(401));assert.equal(s.get(b.id,b.token).revision,0);
  s.close();s=openStore(path);assert.throws(()=>s.get(a.id,a.token),failure(401));const raw=await readFile(path);assert(!raw.includes(a.token));assert(!raw.includes(a.key));assert(!raw.includes(b.token));
 }finally{s.close();await rm(dir,{recursive:true,force:true})}
});
test('HTTP real API enforces auth, method, origin, JSON, CAS; concurrent put only one commits',async()=>{
 const s=openStore(':memory:'),a=split(s.create().code),b=split(s.create().code),server=makeServer(s);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/api/p08/accounts/'+a.id;
 const req=(method,token=a.token,body,headers={})=>fetch(base,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 try{
  assert.equal((await req('GET',b.token)).status,401);assert.equal((await req('GET',a.token,undefined,{Origin:'https://untrusted.invalid'})).status,403);assert.equal((await req('POST')).status,405);
  assert.equal((await req('PUT',a.token,{expected:0,operation:randomUUID(),box:{}})).status,400);
  const [x,y]=await Promise.all([req('PUT',a.token,{expected:0,operation:randomUUID(),box:box()}),req('PUT',a.token,{expected:0,operation:randomUUID(),box:box()})]);assert.deepEqual([x.status,y.status].sort(),[200,409]);assert.equal((await (await req('GET')).json()).revision,1);
  assert.equal((await req('DELETE',a.token,{expected:0})).status,409);assert.equal((await req('DELETE',a.token,{expected:1})).status,200);assert.equal((await req('GET')).status,401);
 }finally{await new Promise(r=>server.close(r));s.close()}
});
