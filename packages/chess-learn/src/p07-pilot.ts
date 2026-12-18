import {validateDose} from './p07-measure.ts';
import {BANDS,DAY,STUDY_VERSION,assignmentCode,exportSummary} from './p07-state.ts';
import type {Assignment,Band,Arm} from './p07-state.ts';
import {FORM_SIZE,FORM_VERSION,WAVE_IDS,waveForm} from './p07-forms.ts';
export type RosterEntry=Readonly<{id:string;band:Band}>;
export type Allocation=Readonly<{protocol:typeof STUDY_VERSION;seed:number;assignments:readonly Assignment[]}>;
type Summary=ReturnType<typeof exportSummary>;
function random(seed:number){if(!Number.isSafeInteger(seed)||seed<1||seed>0xffffffff)throw Error('invalid_random_seed');let n=seed>>>0;return (limit:number)=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)%limit}}
function shuffle<T>(a:readonly T[],rand:ReturnType<typeof random>):T[]{const b=[...a];for(let i=b.length-1;i>0;i--){const j=rand(i+1);[b[i],b[j]]=[b[j]!,b[i]!]}return b}
/** Offline coordinator randomization; seed and roster must be locked before outcomes are collected.
 * Equal arm balance within each self-reported stratum (difference <=1).
 * Form rotation balanced within each stratum/arm (difference <=1). */
export function allocate(roster:readonly RosterEntry[],seed:number):Allocation{
 if(!Array.isArray(roster)||roster.length<2||roster.length>10000)throw Error('invalid_roster');const ids=new Set<string>();
 for(const r of roster){if(!r||!BANDS.includes(r.band)||ids.has(r.id))throw Error('invalid_roster_entry');assignmentCode({...r,arm:'adaptive',rotation:0});ids.add(r.id)}
 const rand=random(seed),assignments:Assignment[]=[];
 for(const band of BANDS){const group=shuffle(roster.filter(r=>r.band===band).sort((a,b)=>a.id.localeCompare(b.id)),rand),first=rand(2),offsets=[rand(5),rand(5)],counts=[0,0];
  for(const [i,r] of group.entries()){const slot=(i+first)%2,arm:Arm=slot===0?'adaptive':'comparison',rotation=(offsets[slot]!+counts[slot]!)%5;counts[slot]=counts[slot]!+1;assignments.push({...r,arm,rotation})}
 }
 return {protocol:STUDY_VERSION,seed,assignments:assignments.sort((a,b)=>a.id.localeCompare(b.id))}
}
const mean=(v:readonly number[])=>v.reduce((n,x)=>n+x,0)/v.length;
const pct=(score:number)=>100*score/FORM_SIZE;
function validateSummary(s:Summary,a:Assignment){
 if(!s||s.schema!==1||s.protocol!==STUDY_VERSION||s.formsVersion!==FORM_VERSION||s.mode!=='pilot'||s.participant!==a.id||s.band!==a.band||s.arm!==a.arm||s.rotation!==a.rotation||typeof s.withdrawn!=='boolean'||!Array.isArray(s.waves)||s.waves.length>5)throw Error('summary_assignment_mismatch');
 for(const [i,w] of s.waves.entries()){
  if(w.wave!==WAVE_IDS[i]||w.formId!==waveForm(a.rotation,w.wave)||w.total!==FORM_SIZE||![w.correct,w.skipped,w.activeMs,w.startedAt,w.completedAt].every(x=>Number.isSafeInteger(x)&&Number(x)>=0)||w.correct+w.skipped>FORM_SIZE||w.activeMs>FORM_SIZE*3600000||w.completedAt!<w.startedAt)throw Error('invalid_pilot_wave');
  if(i===0){if(w.dose!==null)throw Error('invalid_baseline_dose')}else validateDose(w.dose!,s.waves[0]!.completedAt!,w.startedAt);
  if(i===1&&w.startedAt<s.waves[0]!.completedAt!+28*DAY||i>=2&&w.startedAt<s.waves[1]!.completedAt!+(i-1)*28*DAY)throw Error('pilot_wave_early');
 }
}
export function analyzePilot(allocation:Allocation,summaries:readonly Summary[],seed=87123){
 if(allocation.protocol!==STUDY_VERSION||allocate(allocation.assignments.map(a=>({id:a.id,band:a.band})),allocation.seed).assignments.map(assignmentCode).join('|')!==allocation.assignments.map(assignmentCode).join('|'))throw Error('allocation_not_reproducible');
 const by=new Map<string,Summary>();for(const s of summaries){const a=allocation.assignments.find(a=>a.id===s.participant);if(!a||by.has(s.participant))throw Error('unassigned_or_duplicate_summary');validateSummary(s,a);by.set(s.participant,s)}
 const groups=(['adaptive','comparison'] as const).map(arm=>{
  const people=allocation.assignments.filter(a=>a.arm===arm),observed:number[]=[],ranges:Array<[number,number]>=[];
  let absent=0,withdrawn=0,baselineOnly=0;const retention=[0,0,0];
  for(const a of people){const s=by.get(a.id),b=s?.waves[0],p=s?.waves[1];if(!s){absent++;ranges.push([-FORM_SIZE,FORM_SIZE]);continue}
   if(s.withdrawn){withdrawn++;ranges.push([-FORM_SIZE,FORM_SIZE]);continue}
   if(b&&p){const d=p.correct-b.correct;observed.push(d);ranges.push([d,d])}else if(b){baselineOnly++;ranges.push([-b.correct,FORM_SIZE-b.correct])}else{ranges.push([-FORM_SIZE,FORM_SIZE])}
   for(let i=0;i<3;i++)if(s.waves[i+2])retention[i]=retention[i]!+1
  }
  return {arm,assigned:people.length,observed:observed.length,absent,withdrawn,baselineOnly,missing:people.length-observed.length,retentionCompleted:retention,meanChangePoints:observed.length?pct(mean(observed)):null,assignedBound:people.length?[pct(mean(ranges.map(r=>r[0]))),pct(mean(ranges.map(r=>r[1])))]:null,values:observed}
 });
 const a=groups[0]!,b=groups[1]!,difference=a.values.length&&b.values.length?pct(mean(a.values)-mean(b.values)):null;
 let interval:number[]|null=null;
 // Exploratory percentile bootstrap across independent consenting participants, not question rows.
 // Minimum per arm is a reporting guard only, not a power or validity claim.
 if(a.values.length>=5&&b.values.length>=5){const rand=random(seed),draw=(v:number[])=>mean(v.map(()=>v[rand(v.length)]!));const samples=Array.from({length:4000},()=>pct(draw(a.values)-draw(b.values))).sort((x,y)=>x-y);interval=[samples[99]!,samples[3899]!]}
 return {protocol:STUDY_VERSION,scope:'available-case exploratory change; not ITT estimate or efficacy proof',assigned:allocation.assignments.length,received:summaries.length,groups:groups.map(({values:_,...g})=>g),differencePercentagePoints:difference,bootstrap95AvailableCases:interval,bootstrapSeed:seed,bootstrapReplicates:interval?4000:0,assignedDifferenceBound:a.assignedBound&&b.assignedBound?[a.assignedBound[0]!-b.assignedBound[1]!,a.assignedBound[1]!-b.assignedBound[0]!]:null,limitations:['No imputation for missing participants; assigned bounds show extreme possible scores, not a CI.','Forms structurally matched but not psychometrically equated.','Equal full dose and intervention compliance require external observation; academy time is partial.','No causal conclusion or Elo conversion.']}
}
export const TASKS=['onboarding','promotion','lesson','analysis','cancel_job','find_due'] as const;
type Task=typeof TASKS[number];
type Outcome='unassisted'|'assisted'|'failed'|'not_attempted';
export type UsabilityParticipant={id:string;band:Band;device:'desktop'|'phone'|'tablet';input:'touch'|'pointer'|'keyboard'|'other'};
export type TaskObservation={id:string;task:Task;outcome:Outcome;activeMs:number};
function wilson(k:number,n:number){if(n===0)return null;const z=1.95996398454,p=k/n,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,c-h),Math.min(1,c+h)]}
export function analyzeUsability(participants:readonly UsabilityParticipant[],observations:readonly TaskObservation[]){
 const ids=new Set<string>();for(const p of participants){if(!p.id||!/^[A-Za-z0-9_-]{1,80}$/.test(p.id)||ids.has(p.id)||!BANDS.includes(p.band)||!['desktop','phone','tablet'].includes(p.device)||!['touch','pointer','keyboard','other'].includes(p.input))throw Error('invalid_usability_participant');ids.add(p.id)}
 const by=new Map<string,TaskObservation>();for(const o of observations){const k=o.id+':'+o.task;if(!ids.has(o.id)||!TASKS.includes(o.task)||!['unassisted','assisted','failed','not_attempted'].includes(o.outcome)||!Number.isSafeInteger(o.activeMs)||o.activeMs<0||o.activeMs>3600000||o.outcome==='not_attempted'&&o.activeMs!==0||by.has(k))throw Error('invalid_usability_observation');by.set(k,o)}
 const perTask=TASKS.map(task=>{const rows=participants.flatMap(p=>{const x=by.get(p.id+':'+task);return x?[x]:[]}),success=rows.filter(r=>r.outcome==='unassisted').length;return {task,assigned:participants.length,observed:rows.length,unassisted:success,assisted:rows.filter(r=>r.outcome==='assisted').length,failed:rows.filter(r=>r.outcome==='failed').length,notAttempted:rows.filter(r=>r.outcome==='not_attempted').length,unrecorded:participants.length-rows.length,meanUnassistedSeconds:success?mean(rows.filter(r=>r.outcome==='unassisted').map(r=>r.activeMs))/1000:null}})
 const allSuccess=participants.filter(p=>TASKS.every(t=>by.get(p.id+':'+t)?.outcome==='unassisted')).length,denominator=participants.length*TASKS.length,n=perTask.reduce((n,t)=>n+t.unassisted,0);
 return {participants:participants.length,taskOpportunities:denominator,unassisted:n,taskCompletionFraction:denominator?n/denominator:null,target:0.9,targetDescriptivelyMet:denominator? n/denominator>=.9:null,allTasksUnassisted:allSuccess,participantWilson95:wilson(allSuccess,participants.length),perTask,scope:'Target is descriptive; no independent CI treating correlated tasks as independent observations.'}
}
export function planSample(sdPercentagePoints:number,minDifference:number,dropout:number){
 if(![sdPercentagePoints,minDifference,dropout].every(Number.isFinite)||sdPercentagePoints<=0||minDifference<=0||minDifference>200||dropout<0||dropout>=1)throw Error('invalid_power_assumptions');
 const perArm=Math.ceil(2*((1.95996398454+.84162123357)*sdPercentagePoints/minDifference)**2);
 return {alpha:.05,power:.8,sdPercentagePoints,minDifference,dropout,completePerArm:perArm,enrollPerArm:Math.ceil(perArm/(1-dropout)),method:'Equal-arm normal approximation for difference in mean change; requires pilot variance and design review.'}
}
