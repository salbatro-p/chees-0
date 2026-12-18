import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,dispatch} from '../../../packages/chess-domain/src/game.ts';
import {encode} from '../../../packages/chess-domain/src/record.ts';
import {parseUci} from '../../../packages/chess-domain/src/rules.ts';
import {createLearning} from '../../../packages/chess-learn/src/state.ts';
import {encodeLearning} from '../../../packages/chess-learn/src/record.ts';
import {emptyBook as emptyNotebook,encodeBook} from '../../../packages/chess-review/src/notebook.ts';
import {emptyBook as emptyLab} from '../../../packages/chess-learn/src/p06-state.ts';
import {createRecord,STUDY_VERSION} from '../../../packages/chess-learn/src/p07-state.ts';
import {canonical,createBackup,parseBackup,describe,sha256} from '../src/profile-codec.ts';
import {parsePairing,seal,unseal,plan} from '../src/sync-client.ts';
const t=1780000000000,pair=parsePairing('ca1.'+'ab'.repeat(16)+'.'+'cd'.repeat(32)+'.'+'ef'.repeat(32));
const fixtures=()=>{
 let g=createGame('backup-fixture');const r=dispatch(g,{type:'move',id:'m1',expectedRevision:0,actor:'w',intent:parseUci('e2e4')},0);assert(r.ok);g=r.game;
 return {game:encode(g),academy:encodeLearning(createLearning('test',t)),notebook:encodeBook(emptyNotebook()),lab:emptyLab()};
};
test('P08 backup canonical stable order, exact replay, all four portable records and optional fifth',async()=>{
 const data=fixtures(),b=await createBackup(data,'portable',t),copy=await parseBackup(JSON.stringify(b));assert.deepEqual(copy,b);assert.equal(b.digest,await sha256(canonical(Object.fromEntries(Object.entries(data).reverse()))));assert.equal((await describe(copy.data))[0]!.count,1);
 const full=await createBackup({...data,study:createRecord({id:'test-study',band:'unknown',createdAt:t,rotation:0,mode:'personal',arm:null,consentVersion:STUDY_VERSION})},'full',t);assert.equal((await describe((await parseBackup(JSON.stringify(full))).data)).length,5);
});
test('P08 tampered, malformed, unsupported version, private-scope and corrupt domain data rejected',async()=>{
 const b=await createBackup(fixtures(),'portable',t);
 await assert.rejects(parseBackup(JSON.stringify({...b,digest:'0'.repeat(64)})),/backup_digest/);
 await assert.rejects(parseBackup(JSON.stringify({...b,schema:2})),/backup_version/);
 await assert.rejects(createBackup({...b.data,study:null},'portable'),/backup_domains/);
 await assert.rejects(createBackup({...b.data,game:{version:1,payload:'{}',checksum:'bad'}},'portable'));
 await assert.rejects(createBackup({...b.data,lab:{version:1,revision:-1,history:[]}},'portable'));
 assert.throws(()=>canonical({x:undefined}));assert.throws(()=>canonical(Infinity));assert.throws(()=>canonical(Array.from({length:1},()=>{let o:unknown={};for(let i=0;i<65;i++)o=[o];return o})));
});
test('P08 AES-GCM sealed portable record, fresh nonce, authenticated account binding and tamper rejection',async()=>{
 const data=fixtures(),a=await seal(pair,data),b=await seal(pair,data);assert.notEqual(a.iv,b.iv);assert.notEqual(a.ciphertext,b.ciphertext);assert.deepEqual((await unseal(pair,a)).data,data);
 await assert.rejects(unseal({...pair,key:'f'.repeat(64)},a),/sync_decryption_failed/);
 await assert.rejects(unseal({...pair,account:'0'.repeat(32)},a),/sync_decryption_failed/);
 await assert.rejects(unseal(pair,{...a,ciphertext:(a.ciphertext[0]==='A'?'B':'A')+a.ciphertext.slice(1)}),/sync_decryption_failed/);
 await assert.rejects(seal(pair,{...data,study:null}),/backup_domains/);assert.throws(()=>parsePairing('bad'));
});
test('P08 explicit conflict on unknown base or concurrent change; identical and one-sided change classification',()=>{
 assert.equal(plan('a',null,null),'empty_remote');assert.equal(plan('a','a',null),'identical');assert.equal(plan('a','b',null),'conflict');assert.equal(plan('a','b','a'),'download');assert.equal(plan('a','b','b'),'upload');assert.equal(plan('a','b','c'),'conflict');
});
