import {ACTIVE_IDS,active,skill} from './graph.ts';
import type {ActiveSkill} from './graph.ts';
import {BANK_VERSION,ITEMS,item} from './content.ts';
import type {Item} from './content-types.ts';
import {grade} from './objectives.ts';
import type {Answer} from './objectives.ts';
export const DAY=86400000;
export const BUDGETS=[15,30,45,60,90] as const;
export type Budget=typeof BUDGETS[number];
export type Purpose='diagnostic'|'practice'|'review'|'transfer';
export type Config=Readonly<{budget:Budget;goal:ActiveSkill|'foundation'}>;
export type ActiveAttempt=Readonly<{id:string;itemId:string;purpose:Purpose;startedAt:number;hints:number;activeMs:number;firstExposure:boolean}>;
export type Attempt=Readonly<ActiveAttempt&{endedAt:number;outcome:'correct'|'incorrect'|'skipped';answer:Answer|null;independent:boolean}>;
export type Review=Readonly<{itemId:string;stage:number;dueAt:number;last:'correct'|'incorrect'|'assisted'|'skipped'}>;
export type Initial=Readonly<{id:string;createdAt:number;bankVersion:string}>;
export type Event=(Readonly<{type:'configure';config:Config}>
 |Readonly<{type:'start';itemId:string;purpose:Purpose;attemptId:string}>
 |Readonly<{type:'hint';attemptId:string;elapsedMs:number}>
 |Readonly<{type:'checkpoint';attemptId:string;elapsedMs:number}>
 |Readonly<{type:'submit';attemptId:string;answer:Answer;elapsedMs:number}>
 |Readonly<{type:'skip';attemptId:string;elapsedMs:number}>
)&Readonly<{id:string;at:number;expectedRevision:number}>;
export type Draft=Event extends infer E? E extends Event?Omit<E,'id'|'at'|'expectedRevision'>:never:never;
export type LearningState=Readonly<{initial:Initial;revision:number;events:readonly Event[];config:Config;active:ActiveAttempt|null;attempts:readonly Attempt[];exposed:readonly string[];reviews:Readonly<Record<string,Review>>;milestones:readonly ActiveSkill[]}>;
export type Rejection='invalid_event'|'duplicate'|'stale'|'active_exists'|'not_eligible'|'no_active'|'wrong_attempt'|'hint_forbidden'|'hint_limit'|'invalid_answer'|'capacity';
export type Transition={ok:true;state:LearningState}|{ok:false;reason:Rejection};
const reject=(reason:Rejection):Transition=>({ok:false,reason});
const validId=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const validTime=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=8_000_000_000_000_000;
const validElapsed=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=60*60*1000;
const validConfig=(v:unknown):v is Config=>!!v&&typeof v==='object'&&BUDGETS.includes((v as Config).budget)&&((v as Config).goal==='foundation'||active((v as Config).goal));
const purposeValid=(v:unknown):v is Purpose=>['diagnostic','practice','review','transfer'].includes(String(v));
const hasFamily=(s:LearningState,i:Item)=>s.exposed.includes(i.family);
export function createLearning(id:string,createdAt:number):LearningState{
 if(!validId(id)||!validTime(createdAt))throw Error('invalid_learning_initial');
 return {initial:{id,createdAt,bankVersion:BANK_VERSION},revision:0,events:[],config:{budget:30,goal:'foundation'},active:null,attempts:[],exposed:[],reviews:{},milestones:[]};
}
export type Stats=Readonly<{id:ActiveSkill;attempts:number;independent:number;correct:number;alpha:number;beta:number;diagnostic:number;diagnosticCorrect:number;transfer:number;transferCorrect:number;practiceReady:boolean;transferReady:boolean;qualified:boolean;due:number;reviewFailures:number;hinted:number;recentCorrect:number;recentTotal:number}>;
export function stats(s:LearningState,id:ActiveSkill,now:number):Stats{
 const as=s.attempts.filter(a=>item(a.itemId).skill===id),ps=as.filter(a=>a.purpose==='practice'&&a.independent),correct=ps.filter(a=>a.outcome==='correct').length,ds=as.filter(a=>a.purpose==='diagnostic'),ts=as.filter(a=>a.purpose==='transfer'&&a.firstExposure),a=skill(id).assessment;
 const recent=ps.slice(-a.min_unassisted_new),recentCorrect=recent.filter(x=>x.outcome==='correct').length;
 const practiceReady=ps.length>=a.min_unassisted_new&&recentCorrect/recent.length>=a.rolling_correct_target;
 const diagnosticCorrect=ds.filter(x=>x.outcome==='correct').length,transferCorrect=ts.filter(x=>x.outcome==='correct').length;
 const transferReady=practiceReady||(ds.length>=2&&diagnosticCorrect===ds.length);
 return {id,attempts:as.length,independent:ps.length,correct,alpha:2+correct,beta:2+ps.length-correct,diagnostic:ds.length,diagnosticCorrect,transfer:ts.length,transferCorrect,practiceReady,transferReady,qualified:s.milestones.includes(id),due:Object.values(s.reviews).filter(r=>item(r.itemId).skill===id&&r.dueAt<=now).length,reviewFailures:as.filter(a=>a.purpose==='review'&&(a.outcome!=='correct'||a.hints>0)).length,hinted:as.filter(a=>a.hints>0).length,recentCorrect,recentTotal:recent.length};
}
export function eligible(s:LearningState,i:Item,purpose:Purpose,now:number):boolean{
 if(!active(i.skill))return false;
 if(purpose==='review')return i.partition==='practice'&&s.reviews[i.id]!==undefined&&s.reviews[i.id]!.dueAt<=now;
 if(i.partition!==purpose||hasFamily(s,i))return false;
 return purpose!=='transfer'||stats(s,i.skill,now).transferReady;
}
export function eligibleItems(s:LearningState,purpose:Purpose,now:number,id?:ActiveSkill):readonly Item[]{
 return ITEMS.filter(i=>(id===undefined||id===i.skill)&&eligible(s,i,purpose,now));
}
function validAnswer(i:Item,value:unknown):value is Answer{
 if(!value||typeof value!=='object')return false;
 const a=value as Answer;
 return i.proof.mode==='move'?a.kind==='move'&&typeof a.uci==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci):a.kind==='choice'&&typeof a.value==='string'&&!!i.proof.choices?.some(x=>x.value===a.value);
}
export function transition(s:LearningState,e:Event):Transition{
 if(!e||typeof e!=='object'||!validId(e.id)||!validTime(e.at)||e.at<(s.events.at(-1)?.at??s.initial.createdAt)||!Number.isSafeInteger(e.expectedRevision)||e.expectedRevision<0)return reject('invalid_event');
 if(s.events.some(v=>v.id===e.id))return reject('duplicate');
 if(e.expectedRevision!==s.revision)return reject('stale');
 if(s.events.length>=20000)return reject('capacity');
 const finish=(patch:Partial<LearningState>):Transition=>({ok:true,state:{...s,...patch,revision:s.revision+1,events:[...s.events,structuredClone(e)]}});
 if(e.type==='configure'){
  if(!validConfig(e.config))return reject('invalid_event');
  return finish({config:{...e.config}});
 }
 if(e.type==='start'){
  if(s.active)return reject('active_exists');
  if(!validId(e.attemptId)||!validId(e.itemId)||!purposeValid(e.purpose)||s.attempts.some(a=>a.id===e.attemptId))return reject('invalid_event');
  let i:Item;try{i=item(e.itemId)}catch{return reject('invalid_event')}
  if(!eligible(s,i,e.purpose,e.at))return reject('not_eligible');
  const fresh=!hasFamily(s,i);
  return finish({active:{id:e.attemptId,itemId:i.id,purpose:e.purpose,startedAt:e.at,hints:0,activeMs:0,firstExposure:fresh},exposed:fresh?[...s.exposed,i.family]:s.exposed});
 }
 if(e.type!=='hint'&&e.type!=='submit'&&e.type!=='skip'&&e.type!=='checkpoint')return reject('invalid_event');
 if(!s.active)return reject('no_active');
 if(e.attemptId!==s.active.id)return reject('wrong_attempt');
 if(!validElapsed(e.elapsedMs)||s.active.activeMs+e.elapsedMs>4*60*60*1000)return reject('invalid_event');
 const a=s.active,i=item(a.itemId),activeMs=a.activeMs+e.elapsedMs;
 if(e.type==='checkpoint')return finish({active:{...a,activeMs}});
 if(e.type==='hint'){
  if(a.purpose!=='practice'&&a.purpose!=='review')return reject('hint_forbidden');
  if(a.hints>=2)return reject('hint_limit');
  return finish({active:{...a,hints:a.hints+1,activeMs}});
 }
 if(e.type==='submit'&&!validAnswer(i,e.answer))return reject('invalid_answer');
 const outcome=e.type==='skip'?'skipped':grade(i.proof,e.answer)?'correct':'incorrect';
 const independent=a.purpose==='practice'&&a.firstExposure&&a.hints===0&&outcome!=='skipped';
 const attempt:Attempt={...a,activeMs,endedAt:e.at,outcome,answer:e.type==='submit'?structuredClone(e.answer):null,independent};
 let reviews=s.reviews;
 if(a.purpose==='practice'||a.purpose==='review'){
  const old=reviews[i.id],intervals=skill(i.skill).assessment.review_intervals_days;
  const good=outcome==='correct'&&a.hints===0;
  const stage=a.purpose==='review'&&good&&old?Math.min(old.stage+1,intervals.length-1):0;
  const last:Review['last']=outcome==='skipped'?'skipped':outcome==='incorrect'?'incorrect':a.hints?'assisted':'correct';
  reviews={...reviews,[i.id]:{itemId:i.id,stage,dueAt:e.at+intervals[stage]!*DAY,last}};
 }
 const attempts=[...s.attempts,attempt];
 const st=stats({...s,attempts,reviews},i.skill,e.at),threshold=skill(i.skill).assessment;
 // A recorded milestone is provisional evidence, retained even if later reviews fail.
 // The UI separately shows current retrieval due; no rated-game transfer or Elo claim.
 const qualified=st.practiceReady&&st.transfer>=threshold.transfer_test_total&&st.transferCorrect>=threshold.transfer_test_min_correct;
 const milestones=qualified&&!s.milestones.includes(i.skill)?[...s.milestones,i.skill]:s.milestones;
 return finish({active:null,attempts,reviews,milestones});
}
export function restoreLearning(initial:Initial,events:readonly Event[]):LearningState{
 if(!initial||initial.bankVersion!==BANK_VERSION||!Array.isArray(events)||events.length>20000)throw Error('unsupported_learning_record');
 let s=createLearning(initial.id,initial.createdAt);
 for(const e of events){const r=transition(s,e);if(!r.ok)throw Error('invalid_learning_replay:'+r.reason);s=r.state}
 return s;
}
export function allStats(s:LearningState,now:number):readonly Stats[]{return ACTIVE_IDS.map(id=>stats(s,id,now))}
