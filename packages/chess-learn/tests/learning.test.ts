import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ACTIVE_IDS,SKILLS,validateGraph} from '../src/graph.ts';
import {ITEMS,validateBank,item} from '../src/content.ts';
import {fingerprint} from '../src/fingerprint.ts';
import {createLearning,transition,restoreLearning,DAY,BUDGETS,stats,eligibleItems} from '../src/state.ts';
import type {LearningState,Draft,Event,Purpose} from '../src/state.ts';
import type {Item} from '../src/content-types.ts';
import type {Answer} from '../src/objectives.ts';
import {grade,proveObjective} from '../src/objectives.ts';
import {buildPlan,nextItem} from '../src/planner.ts';
import {encodeLearning,decodeLearning} from '../src/record.ts';
import {createGame,dispatch} from '../../chess-domain/src/game.ts';
import {INITIAL_FEN,parseUci,applyLegalMove,readPosition} from '../../chess-domain/src/rules.ts';
const T=Date.UTC(2026,11,18,12);
const initial=()=>createLearning('learner',T);
function ev(s:LearningState,d:Draft,at=T,id='e-'+s.revision):Event{return {...d,id,at:Math.max(at,s.events.at(-1)?.at??s.initial.createdAt),expectedRevision:s.revision} as Event}
function go(s:LearningState,d:Draft,at=T):LearningState{const r=transition(s,ev(s,d,at));assert(r.ok,JSON.stringify(r));return r.state}
const choose=(i:Item,v=i.proof.answers[0]!):Answer=>i.proof.mode==='move'?{kind:'move',uci:v}:{kind:'choice',value:v};
const pick=(purpose:Purpose,id='F01')=>ITEMS.find(i=>i.partition===purpose&&i.skill===id)!;
function start(s:LearningState,i:Item,p:Purpose=i.partition,at=T):LearningState{return go(s,{type:'start',itemId:i.id,purpose:p,attemptId:'a-'+s.revision},at)}
function submit(s:LearningState,v?:Answer,at=T):LearningState{assert(s.active);return go(s,{type:'submit',attemptId:s.active.id,answer:v??choose(item(s.active.itemId)),elapsedMs:1500},at)}
test('QA-025: original 63-skill DAG valid, reject duplicate missing prerequisite cycle',()=>{
 assert.equal(SKILLS.length,63);assert.deepEqual(validateGraph(SKILLS),[]);
 assert(validateGraph([...SKILLS,SKILLS[0]!]).some(s=>s.startsWith('duplicate:')));
 assert(validateGraph([{...SKILLS[0]!,prerequisites:['missing']}]).some(s=>s.startsWith('missing:')));
 assert(validateGraph([{...SKILLS[0]!,prerequisites:[SKILLS[0]!.id]}]).some(s=>s.startsWith('cycle:')));
});
test('QA-030/031 mechanical: 133 complete original candidates, split family and symmetry disjoint, all proof sets recompute',()=>{
 assert.equal(ITEMS.length,133);assert.deepEqual(validateBank(),[]);assert.equal(new Set(ITEMS.map(i=>i.family)).size,133);assert.equal(new Set(ITEMS.map(i=>fingerprint(i.fen))).size,133);
 const corrupted={...ITEMS[0]!,proof:{...ITEMS[0]!.proof,answers:['a1a8']}};assert(validateBank([corrupted,...ITEMS.slice(1)]).some(x=>x.startsWith('proof_mismatch:')));
 const duplicate={...ITEMS[0]!,id:'another',partition:'transfer' as const,family:'newfamily'};
 assert(validateBank([duplicate,...ITEMS]).some(x=>x.startsWith('symmetry_duplicate:')));
});
test('57 source game histories replay using actual game reducer and no early terminal',()=>{
 let n=0;for(const i of ITEMS){if(i.provenance.kind!=='seeded-legal-game')continue;n++;let g=createGame('legal-'+i.id);
 for(const [k,u] of i.provenance.history!.entries()){const r=dispatch(g,{id:'m'+k,expectedRevision:k,type:'move',actor:g.position.turn,intent:parseUci(u)},0);assert(r.ok,i.id+' '+k);g=r.game}
 assert.equal(g.position.fen,i.fen);assert.equal(g.status,'running');
 }assert.equal(n,57)
});
test('all mate-in-one acceptance moves end in checkmate; non-mating moves rejected',()=>{
 for(const i of ITEMS.filter(i=>i.goal.kind==='mate_one')){
  for(const u of i.proof.answers){const r=applyLegalMove(i.fen,parseUci(u));assert(r.ok&&r.position.checkmate,i.id+' '+u)}
  for(const m of readPosition(i.fen).legal.filter(m=>!m.san.endsWith('#')))assert(!grade(i.proof,{kind:'move',uci:m.uci}));
 }
});
test('promotion and en passant precise proof; castling questions include positive and negative',()=>{
 const promos=ITEMS.filter(i=>i.goal.kind==='promotion'),types=new Set(promos.map(i=>i.goal.kind==='promotion'?i.goal.piece:null));assert.deepEqual(types,new Set(['q','r','n','b']));
 for(const i of promos)for(const u of i.proof.answers){assert(i.goal.kind==='promotion');assert(u.endsWith(i.goal.piece))}
 const ep=ITEMS.filter(i=>i.goal.kind==='ep');assert.equal(ep.length,6);
 for(const i of ep)assert(i.proof.answers.every(u=>u.slice(2,4)===i.fen.split(' ')[3]));
 const c=ITEMS.filter(i=>i.goal.kind==='castle');assert(c.some(i=>i.proof.answers.includes('yes'))&&c.some(i=>i.proof.answers.includes('no')));
});
test('QA-026: assisted correct persists but does not increase alpha or independent evidence',()=>{
 let s=start(initial(),pick('practice'));s=go(s,{type:'hint',attemptId:s.active!.id,elapsedMs:500});s=submit(s);
 assert.equal(s.attempts[0]!.hints,1);assert.equal(s.attempts[0]!.outcome,'correct');assert.equal(s.attempts[0]!.activeMs,2000);assert.equal(stats(s,'F01',T).alpha,2);assert.equal(stats(s,'F01',T).independent,0);
 assert.equal(s.reviews[s.attempts[0]!.itemId]!.last,'assisted');
});
test('unassisted first exposure correct/failure updates Beta; illegal UCI is graded wrong, not a board commit',()=>{
 let s=start(initial(),pick('practice'));s=submit(s);assert.equal(stats(s,'F01',T).alpha,3);
 s=start(s,eligibleItems(s,'practice',T,'F01')[0]!);s=submit(s,{kind:'move',uci:'a1a1'});const v=stats(s,'F01',T);assert.equal(v.beta,3);assert.equal(v.independent,2);assert.equal(v.correct,1);
});
test('QA-027: duplicate, stale and repeated completion do not advance state or evidence',()=>{
 let s=start(initial(),pick('practice'));const e=ev(s,{type:'submit',attemptId:s.active!.id,answer:choose(item(s.active!.itemId)),elapsedMs:1});const r=transition(s,e);assert(r.ok);s=r.state;
 assert.deepEqual(transition(s,e),{ok:false,reason:'duplicate'});assert.deepEqual(transition(s,{...e,id:'other'}),{ok:false,reason:'stale'});
 assert.deepEqual(transition(s,{...e,id:'other',expectedRevision:s.revision}),{ok:false,reason:'no_active'});assert.equal(s.attempts.length,1);
});
test('diagnostic and transfer forbidden hints; assessment does not affect Beta; diagnostic unlocks transfer only',()=>{
 let s=initial();const diagnostic=ITEMS.filter(i=>i.skill==='F01'&&i.partition==='diagnostic');
 for(const i of diagnostic){s=start(s,i);assert.deepEqual(transition(s,ev(s,{type:'hint',attemptId:s.active!.id,elapsedMs:0})),{ok:false,reason:'hint_forbidden'});s=submit(s)}
 assert.equal(stats(s,'F01',T).alpha,2);assert(stats(s,'F01',T).transferReady);s=start(s,pick('transfer'));assert.deepEqual(transition(s,ev(s,{type:'hint',attemptId:s.active!.id,elapsedMs:0})),{ok:false,reason:'hint_forbidden'});s=submit(s);assert(!stats(s,'F01',T).qualified);
 assert.equal(Object.keys(s.reviews).length,0);
});
test('10 new independent + 4/5 held-out qualifies provisional milestone; no assessment repeats',()=>{
 let s=initial();for(const i of ITEMS.filter(i=>i.skill==='F01'&&i.partition==='practice').slice(0,10)){s=start(s,i);s=submit(s)}
 assert(stats(s,'F01',T).practiceReady);
 for(const [idx,i] of ITEMS.filter(i=>i.skill==='F01'&&i.partition==='transfer').entries()){s=start(s,i);s=submit(s,idx===0?{kind:'move',uci:'a1a1'}:undefined)}
 assert(stats(s,'F01',T).qualified);assert.equal(stats(s,'F01',T).transferCorrect,4);assert.equal(eligibleItems(s,'transfer',T,'F01').length,0);assert.equal(stats(s,'F01',T).alpha,12);
});
test('QA-028: UTC due exact, success expands spacing, failure/hint resets, review never boosts new evidence',()=>{
 let s=start(initial(),pick('practice'));const i=item(s.active!.itemId);s=submit(s);assert.equal(s.reviews[i.id]!.dueAt,T+DAY);
 assert.equal(eligibleItems(s,'review',T+DAY-1).length,0);s=start(s,i,'review',T+DAY);s=submit(s,undefined,T+DAY);assert.equal(s.reviews[i.id]!.dueAt,T+4*DAY);assert.equal(s.reviews[i.id]!.stage,1);
 s=start(s,i,'review',T+4*DAY);s=submit(s,{kind:'move',uci:'a1a1'},T+4*DAY);assert.equal(s.reviews[i.id]!.stage,0);assert.equal(s.reviews[i.id]!.dueAt,T+5*DAY);assert.equal(stats(s,'F01',T+5*DAY).alpha,3);
 s=start(s,i,'review',T+5*DAY);s=go(s,{type:'hint',attemptId:s.active!.id,elapsedMs:250},T+5*DAY);s=submit(s,undefined,T+5*DAY);assert.equal(s.reviews[i.id]!.dueAt,T+6*DAY);
});
test('skip records exposure, no independent evidence, future due review only; active cannot be replaced',()=>{
 let s=start(initial(),pick('practice'));const i=item(s.active!.itemId);assert.deepEqual(transition(s,ev(s,{type:'start',itemId:pick('diagnostic').id,purpose:'diagnostic',attemptId:'other'})),{ok:false,reason:'active_exists'});
 s=go(s,{type:'skip',attemptId:s.active!.id,elapsedMs:10});assert.equal(stats(s,'F01',T).independent,0);assert(!eligibleItems(s,'practice',T).some(x=>x.id===i.id));assert(eligibleItems(s,'review',T+DAY).some(x=>x.id===i.id));
});
test('durable active hint and checkpoint survive decode; copy cannot forge result or rewind revision',()=>{
 let s=start(initial(),pick('practice'));s=go(s,{type:'hint',attemptId:s.active!.id,elapsedMs:234});s=go(s,{type:'checkpoint',attemptId:s.active!.id,elapsedMs:12});
 assert.deepEqual(decodeLearning(encodeLearning(s)),s);assert.equal(s.active!.activeMs,246);assert.equal(s.active!.hints,1);
 const env=encodeLearning(s);assert.throws(()=>decodeLearning({...env,payload:env.payload+' '}));assert.throws(()=>restoreLearning({...s.initial,bankVersion:'old'},s.events));
 assert.throws(()=>restoreLearning(s.initial,[...s.events,{...s.events.at(-1)!,id:'x',expectedRevision:999}]));
});
test('QA-029: budgets exact for all presets, max two secondary, review first and active preserved on manual config',()=>{
 let s=initial();for(const b of BUDGETS){s=go(s,{type:'configure',config:{budget:b,goal:'F04'}});const plan=buildPlan(s,T);assert.equal(plan.blocks.reduce((n,x)=>n+x.minutes,0),b);assert(plan.blocks.every(x=>x.minutes>0));assert(plan.secondary.length<=2);assert(plan.blocks.filter(x=>x.type==='play').length<=1)}
 s=start(s,pick('practice'));const a=s.active;s=go(s,{type:'configure',config:{budget:15,goal:'F02'}});assert.deepEqual(s.active,a);
 s=submit(s);const plan=buildPlan(s,T+DAY);assert.equal(plan.blocks[0]?.type,'review');assert.equal(plan.blocks.reduce((n,x)=>n+x.minutes,0),15);
});
test('diagnostic planner samples distinct skills before second item; transfer families cannot be used for training',()=>{
 let s=initial();const completed=new Set<string>();
 for(let n=0;n<7;n++){const i=nextItem(s,'diagnostic',T)!;assert(!completed.has(i.skill));completed.add(i.skill);s=start(s,i);s=submit(s)}
 assert.equal(completed.size,7);assert.deepEqual(transition(s,ev(s,{type:'start',itemId:pick('transfer').id,purpose:'practice',attemptId:'z'})),{ok:false,reason:'not_eligible'});
});
test('seeded event stress: 40 learners random outcomes, hints, skip, review, config; replay identical',()=>{
 let r=0x519f0a;const random=(m:number)=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r%m};
 let count=0;
 for(let n=0;n<40;n++){
  let s=createLearning('sim-'+n,T),now=T;
  for(let j=0;j<35;j++){
   now+=random(3)*DAY;const pool=eligibleItems(s,'practice',now);const due=eligibleItems(s,'review',now);
   const purpose=due.length&&random(3)===0?'review':'practice';const candidates=purpose==='review'?due:pool;if(!candidates.length)break;
   const i=candidates[random(candidates.length)]!;s=start(s,i,purpose,now);
   if(random(4)===0)s=go(s,{type:'hint',attemptId:s.active!.id,elapsedMs:100},now);
   if(random(6)===0)s=go(s,{type:'skip',attemptId:s.active!.id,elapsedMs:10},now);
   else {const wrong=random(4)===0;const alternative=i.proof.mode==='choice'?i.proof.choices!.find(c=>!i.proof.answers.includes(c.value))!.value:'a1a1';s=submit(s,wrong?choose(i,alternative):choose(i),now)}
   if(random(5)===0)s=go(s,{type:'configure',config:{budget:BUDGETS[random(BUDGETS.length)]!,goal:'foundation'}},now);
   assert.equal(s.revision,s.events.length);count++;
  }
  assert.deepEqual(decodeLearning(encodeLearning(s)),s);
  const sum=ACTIVE_IDS.reduce((tot,id)=>tot+stats(s,id,now).independent,0);assert.equal(sum,s.attempts.filter(a=>a.independent).length);
 }
 assert.equal(count,1400)
});
