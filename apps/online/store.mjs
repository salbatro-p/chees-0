import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createGame, dispatch, projectedClock, availableClaims } from '../../packages/chess-domain/src/game.ts';
import { encode, decode } from '../../packages/chess-domain/src/record.ts';
import { parseUci } from '../../packages/chess-domain/src/rules.ts';

const hex = (n=16) => randomBytes(n).toString('hex');
const digest = s => createHash('sha256').update(s).digest('hex');
const idOk = s => typeof s==='string' && /^[a-f0-9]{32}$/.test(s);
const opOk = s => typeof s==='string' && /^[a-zA-Z0-9_-]{16,80}$/.test(s);
const exact = (o, keys, optional=[]) => o && typeof o==='object' && !Array.isArray(o) &&
 keys.every(k=>Object.hasOwn(o,k)) && Object.keys(o).every(k=>keys.includes(k)||optional.includes(k));
const presets=Object.freeze({'3+2':{initialMs:180000,incrementMs:2000},'5+3':{initialMs:300000,incrementMs:3000},'10+5':{initialMs:600000,incrementMs:5000}});
export const failure=(status,error,state)=>({status,body:{error,...(state?{state}:{})}});
const success=(body,status=200)=>({status,body});
const cleanText=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(s);
const allowedCategories=['assistance','collusion','conduct','other'];
export function ratingDelta(w,b,score){return Math.round(24*(score-1/(1+10**((b-w)/400))))}
export class ArenaStore{
 constructor(file,now=Date.now){
  if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700});
  this.db=new DatabaseSync(file);this.nowSource=now;this.lastNow=0;this.cache=new Map();
  this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL, rating INTEGER NOT NULL DEFAULT 1200, rated_games INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, white TEXT NOT NULL REFERENCES accounts(id), black TEXT REFERENCES accounts(id),
    mode TEXT NOT NULL CHECK(mode IN ('casual','competitive')), preset TEXT NOT NULL, phase TEXT NOT NULL CHECK(phase IN ('waiting','active','ended','adjudication','cancelled','void')),
    record TEXT NOT NULL, anchor INTEGER NOT NULL, updated INTEGER NOT NULL, create_op TEXT NOT NULL, UNIQUE(white,create_op), CHECK(white<>black));
  CREATE INDEX IF NOT EXISTS match_white ON matches(white,phase); CREATE INDEX IF NOT EXISTS match_black ON matches(black,phase);
  CREATE INDEX IF NOT EXISTS match_active ON matches(phase);
  CREATE TABLE IF NOT EXISTS operations(match_id TEXT NOT NULL REFERENCES matches(id), account TEXT NOT NULL REFERENCES accounts(id), op TEXT NOT NULL, fingerprint TEXT NOT NULL, accepted_revision INTEGER NOT NULL, PRIMARY KEY(match_id,account,op));
  CREATE TABLE IF NOT EXISTS rating_events(match_id TEXT PRIMARY KEY REFERENCES matches(id), white_before INTEGER NOT NULL, black_before INTEGER NOT NULL, delta INTEGER NOT NULL, score TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id), reporter TEXT NOT NULL REFERENCES accounts(id), category TEXT NOT NULL, details TEXT NOT NULL, state TEXT NOT NULL, resolution TEXT, appeal TEXT, created INTEGER NOT NULL, UNIQUE(match_id,reporter));
  CREATE TABLE IF NOT EXISTS moderation_audit(seq INTEGER PRIMARY KEY, report_id TEXT REFERENCES reports(id), match_id TEXT NOT NULL REFERENCES matches(id), action TEXT NOT NULL, note TEXT NOT NULL, at INTEGER NOT NULL);`);
 }
 close(){this.db.close();this.cache.clear()}
 get(sql,...args){return this.db.prepare(sql).get(...args)}
 all(sql,...args){return this.db.prepare(sql).all(...args)}
 run(sql,...args){return this.db.prepare(sql).run(...args)}
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{const result=fn();this.db.exec('COMMIT');return result}catch(e){this.db.exec('ROLLBACK');this.cache.clear();throw e}}
 time(){const t=this.nowSource();if(!Number.isSafeInteger(t)||t<0)throw Error('invalid_server_clock');this.lastNow=Math.max(t,this.lastNow);return this.lastNow}
 createAccount(name){
  if(!cleanText(name,32)||name.trim().length<2)throw Error('invalid_display_name');
  const id=hex(),token=hex(32);this.run('INSERT INTO accounts(id,token_hash,name) VALUES(?,?,?)',id,digest(token),name.trim());
  return {id,name:name.trim(),credential:id+'.'+token};
 }
 auth(header){
  const m=typeof header==='string'&&/^Bearer ([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(header);if(!m)return null;
  const a=this.get('SELECT * FROM accounts WHERE id=?',m[1]);if(!a||!timingSafeEqual(Buffer.from(a.token_hash,'hex'),Buffer.from(digest(m[2]),'hex')))return null;
  return a.id;
 }
 account(id){return this.get('SELECT id,name,rating,rated_games AS ratedGames FROM accounts WHERE id=?',id)}
 match(id){return idOk(id)?this.get('SELECT * FROM matches WHERE id=?',id):undefined}
 member(row,id){return row&&(row.white===id||row.black===id)}
 actor(row,id){return row.white===id?'w':'b'}
 current(id){return this.get("SELECT * FROM matches WHERE (white=? OR black=?) AND phase IN ('waiting','active','adjudication') ORDER BY updated DESC LIMIT 1",id,id)}
 game(row){
  const cached=this.cache.get(row.id);if(cached?.record===row.record)return cached.game;
  const game=decode(JSON.parse(row.record));
  if(this.cache.size>=128)this.cache.delete(this.cache.keys().next().value);
  this.cache.set(row.id,{record:row.record,game});return game;
 }
 elapsed(row,now){if(row.phase!=='active')return 0;if(now<row.anchor)throw Error('server_clock_regression');return now-row.anchor}
 persist(row,g,now){
  const phase=g.status==='ended'?'ended':g.status==='adjudication'?'adjudication':'active',record=JSON.stringify(encode(g));
  this.run('UPDATE matches SET phase=?, record=?,anchor=?,updated=? WHERE id=?',phase,record,now,now,row.id);
  this.cache.set(row.id,{record,game:g});
  if(phase==='ended'&&row.mode==='competitive'&&row.black&&g.result&&!['imported_result','local_settlement'].includes(g.result.reason)){
   const w=this.account(row.white),b=this.account(row.black),score=g.result.score==='1-0'?1:g.result.score==='0-1'?0:0.5;
   const delta=ratingDelta(w.rating,b.rating,score);
   const inserted=this.run('INSERT OR IGNORE INTO rating_events VALUES(?,?,?,?,?)',row.id,w.rating,b.rating,delta,g.result.score);
   if(inserted.changes===1){
    this.run('UPDATE accounts SET rating=rating+?,rated_games=rated_games+1 WHERE id=?',delta,row.white);
    this.run('UPDATE accounts SET rating=rating-?,rated_games=rated_games+1 WHERE id=?',delta,row.black);
   }
  }
  return this.match(row.id);
 }
 settle(row,now){
  if(row.phase!=='active')return row;
  const g=this.game(row),elapsed=this.elapsed(row,now);
  if(projectedClock(g,elapsed)[g.position.turn]!==0)return row;
  const out=dispatch(g,{type:'tick',id:'server_'+hex(),expectedRevision:g.revision},elapsed);
  if(!out.ok)throw Error('deadline_reducer:'+out.reason);
  return this.persist(row,out.game,now);
 }
 sweep(){const now=this.time();for(const {id} of this.all("SELECT id FROM matches WHERE phase='active'"))this.tx(()=>this.settle(this.match(id),now))}
 view(row,id,now){
  const g=this.game(row),clock=projectedClock(g,this.elapsed(row,now));
  const rating=this.get('SELECT score,delta,white_before AS whiteBefore,black_before AS blackBefore FROM rating_events WHERE match_id=?',row.id);
  const report=this.get('SELECT id,category,state,resolution,appeal FROM reports WHERE match_id=? AND reporter=?',row.id,id);
  return {id:row.id,mode:row.mode,preset:row.preset,phase:row.phase,revision:g.revision,serverTime:now,ownColor:this.actor(row,id),
   white:this.account(row.white),black:row.black?this.account(row.black):null,fen:g.position.fen,turn:g.position.turn,check:g.position.check,
   clock,increment:presets[row.preset].incrementMs,moves:g.moves.map(m=>({uci:m.uci,san:m.san,color:m.color,fullmove:m.fullmove})),
   offer:g.offer,claims:availableClaims(g),result:g.result,pending:g.pending,rating:rating??null,report:report??null};
 }
 me(id){return this.tx(()=>{const now=this.time(),row=this.current(id);const active=row?this.settle(row,now):null;
  const history=this.all('SELECT id,mode,preset,phase,updated FROM matches WHERE white=? OR black=? ORDER BY updated DESC LIMIT 30',id,id);
  return success({account:this.account(id),current:active?this.view(active,id,now):null,history})})}
 create(id,body){
  if(!exact(body,['mode','preset','op'])||!['casual','competitive'].includes(body.mode)||!Object.hasOwn(presets,body.preset)||!opOk(body.op))return failure(400,'invalid_create');
  return this.tx(()=>{const now=this.time();const previous=this.get('SELECT * FROM matches WHERE white=? AND create_op=?',id,body.op);
   if(previous)return previous.mode===body.mode&&previous.preset===body.preset?success({state:this.view(this.settle(previous,now),id,now),duplicate:true}):failure(409,'operation_conflict');
   const active=this.current(id);if(active&&['waiting','active','adjudication'].includes(this.settle(active,now).phase))return failure(409,'active_match_exists');
   const matchId=hex(),g=createGame(matchId,undefined,presets[body.preset]);
   this.run('INSERT INTO matches(id,white,mode,preset,phase,record,anchor,updated,create_op) VALUES(?,?,?,?,?,?,?,?,?)',matchId,id,body.mode,body.preset,'waiting',JSON.stringify(encode(g)),now,now,body.op);
   return success({state:this.view(this.match(matchId),id,now)},201);
  });
 }
 join(id,body){
  if(!exact(body,['code'])||!idOk(body.code))return failure(400,'invalid_invite');
  return this.tx(()=>{const now=this.time();let row=this.match(body.code);
   if(!row)return failure(404,'invite_unavailable');
   if(row.black===id)return success({state:this.view(this.settle(row,now),id,now),duplicate:true});
   if(row.white===id)return failure(409,'self_join');
   if(row.phase!=='waiting'||row.black)return failure(404,'invite_unavailable');
   const active=this.current(id);if(active&&['waiting','active','adjudication'].includes(this.settle(active,now).phase))return failure(409,'active_match_exists');
   const g=this.game(row),out=dispatch(g,{type:'resume',id:'server_'+hex(),expectedRevision:g.revision},0);if(!out.ok)throw Error('resume_rejected');
   this.run('UPDATE matches SET black=? WHERE id=?',id,row.id);row=this.match(row.id);
   row=this.persist(row,out.game,now);return success({state:this.view(row,id,now)});
  });
 }
 read(id,matchId){return this.tx(()=>{let row=this.match(matchId);if(!this.member(row,id))return failure(404,'match_unavailable');const now=this.time();row=this.settle(row,now);return success({state:this.view(row,id,now)})})}
 command(id,matchId,body){
  if(!exact(body,['op','revision','action'])||!opOk(body.op)||!Number.isSafeInteger(body.revision)||body.revision<0||!body.action||typeof body.action!=='object')return failure(400,'invalid_command');
  const a=body.action;let command;
  if(a.type==='move'&&exact(a,['type','uci'])&&typeof a.uci==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci))command={type:'move',intent:parseUci(a.uci),source:'human'};
  else if(['resign','offer','cancel'].includes(a.type)&&exact(a,['type']))command={type:a.type};
  else if(a.type==='answer'&&exact(a,['type','accept'])&&typeof a.accept==='boolean')command={type:'answer',accept:a.accept};
  else if(a.type==='claim'&&exact(a,['type','basis'],['uci'])&&['threefold','fifty'].includes(a.basis)&&(!Object.hasOwn(a,'uci')||(typeof a.uci==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci))))command={type:'claim',basis:a.basis,source:'human',...(a.uci?{prospective:parseUci(a.uci)}:{})};
  else return failure(400,'invalid_action');
  const fingerprint=digest(JSON.stringify([body.revision,command]));
  return this.tx(()=>{let row=this.match(matchId);if(!this.member(row,id))return failure(404,'match_unavailable');
   const now=this.time();row=this.settle(row,now);const state=()=>this.view(row,id,now);
   const duplicate=this.get('SELECT fingerprint,accepted_revision FROM operations WHERE match_id=? AND account=? AND op=?',matchId,id,body.op);
   if(duplicate)return duplicate.fingerprint===fingerprint?success({state:state(),duplicate:true,acceptedRevision:duplicate.accepted_revision}):failure(409,'operation_conflict',state());
   const g=this.game(row);
   if(body.revision!==g.revision)return failure(409,'stale_revision',state());
   if(command.type==='cancel'){
    if(row.phase!=='waiting'||row.white!==id)return failure(409,'cannot_cancel',state());
    this.run("UPDATE matches SET phase='cancelled',updated=? WHERE id=?",now,row.id);row=this.match(row.id);
   }else{
    if(row.phase!=='active')return failure(409,'not_active',state());
    const out=dispatch(g,{...command,actor:this.actor(row,id),id:'server_'+hex(),expectedRevision:g.revision},this.elapsed(row,now));
    if(!out.ok)return failure(409,out.reason,state());row=this.persist(row,out.game,now);
   }
   const revision=this.game(row).revision;
   this.run('INSERT INTO operations VALUES(?,?,?,?,?)',matchId,id,body.op,fingerprint,revision);
   return success({state:state(),acceptedRevision:revision});
  });
 }
 report(id,matchId,body){
  if(!exact(body,['category','details'])||!allowedCategories.includes(body.category)||!cleanText(body.details,600))return failure(400,'invalid_report');
  return this.tx(()=>{const row=this.match(matchId);if(!this.member(row,id)||!row.black)return failure(404,'match_unavailable');const now=this.time();
   if(this.get('SELECT id FROM reports WHERE match_id=? AND reporter=?',matchId,id))return failure(409,'report_exists');
   const reportId=hex();this.run("INSERT INTO reports(id,match_id,reporter,category,details,state,created) VALUES(?,?,?,?,?,'open',?)",reportId,matchId,id,body.category,body.details.trim(),now);
   this.run('INSERT INTO moderation_audit(report_id,match_id,action,note,at) VALUES(?,?,?,?,?)',reportId,matchId,'report','submitted',now);
   return success({reportId},201);
  });
 }
 appeal(id,matchId,body){
  if(!exact(body,['details'])||!cleanText(body.details,600))return failure(400,'invalid_appeal');
  return this.tx(()=>{const r=this.get('SELECT * FROM reports WHERE match_id=? AND reporter=?',matchId,id);
   if(!r)return failure(404,'report_unavailable');if(r.state!=='reviewed'||r.appeal!==null)return failure(409,'appeal_unavailable');
   this.run("UPDATE reports SET state='appealed',appeal=? WHERE id=?",body.details.trim(),r.id);
   this.run('INSERT INTO moderation_audit(report_id,match_id,action,note,at) VALUES(?,?,?,?,?)',r.id,matchId,'appeal','submitted',this.time());return success({reportId:r.id});
  });
 }
 review(reportId,note){
  if(!cleanText(note,600))throw Error('invalid_resolution');
  return this.tx(()=>{const r=this.get('SELECT * FROM reports WHERE id=?',reportId);if(!r||!['open','appealed'].includes(r.state))throw Error('review_unavailable');
   const state=r.state==='open'?'reviewed':'closed';
   this.run('UPDATE reports SET state=?,resolution=? WHERE id=?',state,note.trim(),reportId);
   this.run('INSERT INTO moderation_audit(report_id,match_id,action,note,at) VALUES(?,?,?,?,?)',reportId,r.match_id,state,note.trim(),this.time());return {id:reportId,state};
  });
 }
 voidAdjudication(matchId,note){
  if(!cleanText(note,600))throw Error('invalid_resolution');
  return this.tx(()=>{const r=this.match(matchId);if(!r||r.phase!=='adjudication')throw Error('not_adjudication');
   const now=this.time();this.run("UPDATE matches SET phase='void',updated=? WHERE id=?",now,matchId);
   this.run('INSERT INTO moderation_audit(match_id,action,note,at) VALUES(?,?,?,?)',matchId,'void_unresolved',note.trim(),now);return {id:matchId,phase:'void'};
  });
 }
}
