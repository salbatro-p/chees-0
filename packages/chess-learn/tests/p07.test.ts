import {test} from 'node:test';
import assert from 'node:assert/strict';
import {FORMS,FORM_IDS,FORM_SIZE,WAVE_IDS,waveForm} from '../src/p07-forms.ts';
import {fingerprint} from '../src/fingerprint.ts';
import {ITEMS} from '../src/content.ts';
import {TRANSFERS} from '../../chess-review/src/notebook.ts';
import {CATALOG} from '../src/p06-catalog.ts';
import {certificate} from '../src/p06-state.ts';
import {replayFen,INITIAL_FEN} from '../../chess-domain/src/rules.ts';
import {proveObjective} from '../src/objectives.ts';
import type {Answer} from '../src/objectives.ts';
import {ActiveClock,academyDose,validateDose,skillEvidence} from '../src/p07-measure.ts';
import {createLearning,transition} from '../src/state.ts';
import {DAY,STUDY_VERSION,MAX_ITEM_MS,createRecord,replay,append,nextWave,currentItem,activeAssessment,waveSummary,exportSummary,parseAssignment,assignmentCode} from '../src/p07-state.ts';
import type {Assignment,Draft,Event,Record} from '../src/p07-state.ts';
import {allocate,analyzePilot,analyzeUsability,planSample,TASKS} from '../src/p07-pilot.ts';
const T=Date.UTC(2026,11,18);
const empty=createLearning('empty',T);
const initial=(a?:Assignment)=>createRecord({id:a?.id??'personal',band:a?.band??'unknown',rotation:a?.rotation??0,mode:a?'pilot':'personal',arm:a?.arm??null,createdAt:T,consentVersion:STUDY_VERSION});
function add(r:Record,d:Draft,at=replay(r).lastAt){return append(r,{...d,id:'e'+r.events.length,revision:r.events.length,at} as Event)}
function start(r:Record,at=nextWave(replay(r))!.dueAt){const wave=nextWave(replay(r))!.wave;return add(r,{type:'start',wave,dose:wave==='baseline'?null:academyDose(empty,replay(r).assessments[0]!.completedAt!,at)},at)}
function response(r:Record,correct:boolean){const s=replay(r),i=currentItem(s)!,a=activeAssessment(s)!;const v=i.proof.answers[0]!,answer:Answer|null=correct?(i.proof.mode==='move'?{kind:'move',uci:v}:{kind:'choice',value:v}):null;return add(r,{type:'answer',wave:a.wave,itemId:i.id,answer,ms:1000},s.lastAt+2000)}
function finish(r:Record,score:number){for(let i=0;i<FORM_SIZE;i++)r=response(r,i<score);return r}
test('QA-049 structural holdout: 80 exact proofs, five matched slot profiles, no symmetry repeats in prior static banks or lab demonstrated branches',()=>{
 const ids=new Set<string>(),occupied=new Set([...ITEMS,...TRANSFERS,...CATALOG].map(x=>fingerprint(x.fen)));
 for(const l of CATALOG){if(l.mode==='proof'){for(const k of Object.keys(certificate(l).nodes))occupied.add(fingerprint(k.split('|')[0]!))}else if(l.mode==='opening'){for(const line of l.lines)for(let i=1;i<=line.uci.length;i++)occupied.add(fingerprint(replayFen(l.fen,line.uci.slice(0,i))))}}
 const structure=(f:typeof FORMS[number])=>f.items.map(i=>[i.skill,i.goal.kind,i.goal.kind==='classify'||i.goal.kind==='castle'?i.proof.answers[0]:i.goal.kind==='promotion'?i.goal.piece:i.goal.kind==='escape'?i.goal.mode:null]);
 assert.equal(FORMS.length,5);
 for(const f of FORMS){assert.equal(f.items.length,FORM_SIZE);assert.deepEqual(structure(f),structure(FORMS[0]!));for(const i of f.items){const k=fingerprint(i.fen);assert(!occupied.has(k),i.id);occupied.add(k);assert(!ids.has(i.id));ids.add(i.id);assert.deepEqual(proveObjective(i.fen,i.goal),i.proof);if(i.provenance.history)assert.equal(replayFen(INITIAL_FEN,i.provenance.history),i.fen);assert(Object.isFrozen(i.proof))}}
 assert.equal(ids.size,80);
});
test('all five waves rotate uniquely and each wave receives every form across rotations',()=>{for(let r=0;r<5;r++)assert.equal(new Set(WAVE_IDS.map(w=>waveForm(r,w))).size,5);for(const w of WAVE_IDS)assert.deepEqual(new Set(FORM_IDS.map((_,i)=>waveForm(i,w))),new Set(FORM_IDS));assert.throws(()=>waveForm(5,'baseline'))});
test('one-shot responses and checkpoint progress; stale, foreign, early, forged and over-cap events rejected',()=>{
 let r=start(initial());const q=currentItem(replay(r))!,d={type:'checkpoint' as const,wave:'baseline' as const,itemId:q.id,ms:400};r=add(r,d);assert.equal(activeAssessment(replay(r))!.pendingMs,400);
 assert.equal(waveSummary(activeAssessment(replay(r))!),null);assert.deepEqual(exportSummary(replay(r)).waves,[]);
 assert.throws(()=>add(r,{...d,ms:MAX_ITEM_MS}),/invalid_study_item_event/);
 assert.throws(()=>append(r,{...d,id:'stale',at:T,revision:0}),/invalid_study_event/);
 assert.throws(()=>add(r,{...d,itemId:'wrong'}),/invalid_study_item_event/);
 assert.throws(()=>add(r,{type:'hint'} as unknown as Draft),/unknown_study_event/);
 r=response(r,true);assert.equal(replay(r).assessments[0]!.answers[0]!.activeMs,1400);
 assert.throws(()=>add(r,d),/invalid_study_item_event/);
 const q2=currentItem(replay(r))!;assert.throws(()=>add(r,{type:'answer',wave:'baseline',itemId:q2.id,answer:{kind:'move',uci:'broken'},ms:0}),/invalid_study_answer/);
 for(let i=1;i<16;i++)r=response(r,i<8);const b=exportSummary(replay(r)).waves[0]!;
 assert.equal(b.correct,8);assert.equal(b.total,16);assert.equal(b.skipped,8);assert.equal(b.activeMs,16400);
 assert.throws(()=>start(r,b.completedAt!+27*DAY),/study_wave_not_due/);
 assert(!JSON.stringify(exportSummary(replay(r))).includes('itemId'));
 const corrupt={...r,events:[...r.events,r.events[0]!]};assert.throws(()=>replay(corrupt),/duplicate_study_event/);
});
test('post/retention due from completed waves; aggregate dose and withdrawal, distinct forms',()=>{
 let r=finish(start(initial()),5);
 for(const [i,w] of WAVE_IDS.slice(1).entries()){const s=replay(r),n=nextWave(s)!;assert.equal(n.wave,w);assert.equal(n.dueAt,i===0?s.assessments[0]!.completedAt!+28*DAY:s.assessments[1]!.completedAt!+i*28*DAY);assert.throws(()=>start(r,n.dueAt-1));r=finish(start(r),i+6)}
 const s=replay(r);assert.equal(nextWave(s),null);assert.equal(new Set(s.assessments.map(a=>a.formId)).size,5);assert.equal(exportSummary(s).waves.length,5);
 r=add(r,{type:'withdraw'});assert(replay(r).withdrawn);assert.throws(()=>add(r,{type:'withdraw'}));
 assert.throws(()=>createRecord({...initial().profile,rotation:5}));assert.throws(()=>parseAssignment('P07:a:beginner:fake:2'));
});
test('active clock excludes unfocused time and preserves unsaved remainder after commit',()=>{const c=new ActiveClock(100,true);assert.equal(c.sample(230,false),130);assert.equal(c.sample(1230,true),130);assert.equal(c.sample(1250),150);c.consume(130);assert.equal(c.sample(1300),70);assert.throws(()=>c.sample(100));assert.throws(()=>c.consume(71))});
test('dose counts completed practice only inside whole interval; independent skill evidence separate',()=>{
 let s=createLearning('dose',T);const i=ITEMS.find(i=>i.partition==='practice'&&i.skill==='F01')!;
 const a=transition(s,{type:'start',id:'a',at:T+20,expectedRevision:0,itemId:i.id,purpose:'practice',attemptId:'q'});assert(a.ok);s=a.state;
 const b=transition(s,{type:'submit',id:'b',at:T+4000,expectedRevision:1,attemptId:'q',elapsedMs:3000,answer:{kind:'move',uci:i.proof.answers[0]!}});assert(b.ok);s=b.state;
 const d=academyDose(s,T,T+5000);assert.deepEqual(d,{from:T,to:T+5000,activeMs:3000,attempts:1,independent:1,correct:1,review:0,hinted:0});assert.equal(academyDose(s,T+21,T+5000).attempts,0);assert.equal(skillEvidence(s).find(x=>x.id==='F01')!.correct,1);assert.throws(()=>validateDose({...d,correct:2},T,T+5000));
});
test('coordinator randomization deterministic, balanced by band and rotation, rejects duplicates and invalid codes',()=>{
 const roster=Array.from({length:37},(_,i)=>({id:'p'+i,band:i%2?'beginner' as const:'advanced' as const}));const a=allocate(roster,712);assert.deepEqual(a,allocate([...roster].reverse(),712));
 for(const band of ['beginner','advanced']){const x=a.assignments.filter(a=>a.band===band),k=x.filter(a=>a.arm==='adaptive').length;assert(Math.abs(k-(x.length-k))<=1);for(const arm of ['adaptive','comparison']){const y=x.filter(a=>a.arm===arm);const c=FORM_IDS.map((_,i)=>y.filter(a=>a.rotation===i).length);assert(Math.max(...c)-Math.min(...c)<=1)}}
 for(const x of a.assignments)assert.deepEqual(parseAssignment(assignmentCode(x)),x);assert.throws(()=>allocate([roster[0]!,roster[0]!],712));
});
test('synthetic pilot only: participant-level comparison, missing and withdrawal retained in assignment denominator, bootstrap guarded',()=>{
 const a=allocate(Array.from({length:14},(_,i)=>({id:'synthetic'+i,band:'beginner' as const})),11);
 const summaries=a.assignments.slice(2).map((x,i)=>{let r=finish(start(initial(x)),4);r=finish(start(r),x.arm==='adaptive'?10:6);if(i===0)r=add(r,{type:'withdraw'});return exportSummary(replay(r))});
 const result=analyzePilot(a,summaries);assert.equal(result.assigned,14);assert.equal(result.groups.reduce((n,g)=>n+g.missing,0),3);assert.equal(result.differencePercentagePoints,25);assert(result.assignedDifferenceBound);assert(result.assignedDifferenceBound[0]!<=25&&result.assignedDifferenceBound[1]!>=25);assert.equal(analyzePilot(a,[]).differencePercentagePoints,null);assert.equal(analyzePilot(a,[]).bootstrap95AvailableCases,null);
 assert.throws(()=>analyzePilot(a,[summaries[0]!,summaries[0]!]));assert.throws(()=>analyzePilot(a,[{...summaries[0]!,participant:'unknown'}]));
 const complete=a.assignments.map(x=>exportSummary(replay(finish(start(finish(start(initial(x)),4)),x.arm==='adaptive'?10:6))));assert.deepEqual(analyzePilot(a,complete).bootstrap95AvailableCases,[25,25]);
});
test('synthetic usability: missing counts against 90% target; uncertainty based on participants, not correlated tasks',()=>{
 const participants=[{id:'a',band:'beginner' as const,device:'phone' as const,input:'touch' as const},{id:'b',band:'advanced' as const,device:'desktop' as const,input:'keyboard' as const}];
 const observations=TASKS.map(task=>({id:'a',task,outcome:'unassisted' as const,activeMs:1000}));const r=analyzeUsability(participants,observations);
 assert.equal(r.taskOpportunities,12);assert.equal(r.taskCompletionFraction,.5);assert.equal(r.allTasksUnassisted,1);assert.equal(r.targetDescriptivelyMet,false);assert(r.participantWilson95);assert.equal(r.perTask[0]!.unrecorded,1);
 assert.throws(()=>analyzeUsability(participants,[...observations,observations[0]!]));assert.deepEqual(planSample(20,10,.2).completePerArm,63);assert.equal(planSample(20,10,.2).enrollPerArm,79);
});
