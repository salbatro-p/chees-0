import {FORM_VERSION,FORM_SIZE,WAVE_IDS,form,waveForm} from './p07-forms.ts';
import type {FormId,Wave} from './p07-forms.ts';
import {grade} from './objectives.ts';
import type {Answer} from './objectives.ts';
import {validateDose} from './p07-measure.ts';
import type {Dose} from './p07-measure.ts';
export const STUDY_VERSION='p07-protocol-v1' as const;
export const DAY=86400000,MAX_ITEM_MS=3600000;
export const BANDS=['beginner','intermediate','advanced','unknown'] as const;
export type Band=typeof BANDS[number];
export type Arm='adaptive'|'comparison';
export type Assignment=Readonly<{id:string;band:Band;arm:Arm;rotation:number}>;
export type Profile=Readonly<{id:string;createdAt:number;band:Band;rotation:number;mode:'personal'|'pilot';arm:Arm|null;consentVersion:typeof STUDY_VERSION}>;
export type Response=Readonly<{itemId:string;answer:Answer|null;activeMs:number;at:number;correct:boolean}>;
export type Assessment=Readonly<{wave:Wave;formId:FormId;startedAt:number;completedAt:number|null;answers:readonly Response[];pendingMs:number;dose:Dose|null}>;
export type Event=Readonly<({type:'start';wave:Wave;dose:Dose|null}|{type:'checkpoint';wave:Wave;itemId:string;ms:number}|{type:'answer';wave:Wave;itemId:string;answer:Answer|null;ms:number}|{type:'withdraw'})&{id:string;at:number;revision:number}>;
export type Draft=Event extends infer E?E extends Event?Omit<E,'id'|'at'|'revision'>:never:never;
export type Record=Readonly<{schema:1;version:typeof STUDY_VERSION;formsVersion:string;profile:Profile;events:readonly Event[]}>;
export type State=Readonly<{record:Record;revision:number;assessments:readonly Assessment[];withdrawn:boolean;lastAt:number}>;
const validTime=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<8e15;
const id=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(s);
const rotation=(n:unknown):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<5;
export function assignmentCode(a:Assignment){if(!id(a.id)||!BANDS.includes(a.band)||!['adaptive','comparison'].includes(a.arm)||!rotation(a.rotation))throw Error('invalid_assignment');return ['P07',a.id,a.band,a.arm,a.rotation].join(':')}
export function parseAssignment(code:string):Assignment{const [prefix,pid,band,arm,rot,...rest]=code.trim().split(':');if(prefix!=='P07'||rest.length||!rot||!/^[0-4]$/.test(rot))throw Error('invalid_assignment');const a={id:pid!,band:band as Band,arm:arm as Arm,rotation:Number(rot)};assignmentCode(a);return a}
export function createRecord(profile:Profile):Record{
 if(!id(profile.id)||!validTime(profile.createdAt)||!BANDS.includes(profile.band)||!rotation(profile.rotation)||profile.consentVersion!==STUDY_VERSION||
 !(profile.mode==='personal'&&profile.arm===null||profile.mode==='pilot'&&['adaptive','comparison'].includes(String(profile.arm))))throw Error('invalid_study_profile');
 return {schema:1,version:STUDY_VERSION,formsVersion:FORM_VERSION,profile:{...profile},events:[]}
}
export const activeAssessment=(s:State)=>s.assessments.find(a=>a.completedAt===null)??null;
export function nextWave(s:State):{wave:Wave;dueAt:number}|null{
 if(s.withdrawn||activeAssessment(s)||s.assessments.length>=WAVE_IDS.length)return null;
 const wave=WAVE_IDS[s.assessments.length]!;
 const base=s.assessments[0]?.completedAt,post=s.assessments[1]?.completedAt;
 const dueAt=wave==='baseline'?s.record.profile.createdAt:wave==='post'?base!+28*DAY:post!+({retention4:28,retention8:56,retention12:84}[wave]??0)*DAY;
 return {wave,dueAt}
}
export function currentItem(s:State){const a=activeAssessment(s);return a?form(a.formId)[a.answers.length]??null:null}
function validateAnswer(a:Answer|null,mode:'move'|'choice',choices?:readonly {value:string}[]){
 if(a===null)return;
 if(!a||typeof a!=='object'||!(mode==='move'?a.kind==='move'&&typeof a.uci==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(a.uci):a.kind==='choice'&&choices?.some(c=>c.value===a.value)))throw Error('invalid_study_answer');
}
function apply(s:State,e:Event):State{
 if(s.withdrawn||!id(e.id)||e.revision!==s.revision||!validTime(e.at)||e.at<s.lastAt)throw Error('invalid_study_event');
 let assessments=[...s.assessments],withdrawn=false;
 if(e.type==='withdraw'){withdrawn=true}
 else if(e.type==='start'){
  const n=nextWave(s);if(!n||e.wave!==n.wave||e.at<n.dueAt)throw Error('study_wave_not_due');
  if(e.wave==='baseline'){if(e.dose!==null)throw Error('unexpected_dose')}
  else validateDose(e.dose!,s.assessments[0]!.completedAt!,e.at);
  assessments.push({wave:e.wave,formId:waveForm(s.record.profile.rotation,e.wave),startedAt:e.at,completedAt:null,answers:[],pendingMs:0,dose:e.dose});
 }else if(e.type==='answer'||e.type==='checkpoint'){
  const a=activeAssessment(s),it=currentItem(s);if(!a||!it||e.wave!==a.wave||e.itemId!==it.id||!Number.isSafeInteger(e.ms)||e.ms<0||a.pendingMs+e.ms>MAX_ITEM_MS)throw Error('invalid_study_item_event');
  const elapsed=a.pendingMs+e.ms;
  if(e.type==='checkpoint'){if(e.ms===0)throw Error('empty_checkpoint');assessments[assessments.length-1]={...a,pendingMs:elapsed}}
  else{
   validateAnswer(e.answer,it.proof.mode,it.proof.choices);
   const answers=[...a.answers,{itemId:it.id,answer:e.answer,activeMs:elapsed,at:e.at,correct:e.answer!==null&&grade(it.proof,e.answer)}];
   assessments[assessments.length-1]={...a,answers,pendingMs:0,completedAt:answers.length===FORM_SIZE?e.at:null}
  }
 }else throw Error('unknown_study_event');
 return {...s,revision:s.revision+1,assessments,withdrawn,lastAt:e.at}
}
export function replay(record:Record):State{
 if(!record||record.schema!==1||record.version!==STUDY_VERSION||record.formsVersion!==FORM_VERSION||!Array.isArray(record.events)||record.events.length>12000)throw Error('invalid_study_record');
 createRecord(record.profile);
 let s:State={record,revision:0,assessments:[],withdrawn:false,lastAt:record.profile.createdAt};
 const seen=new Set<string>();for(const e of record.events){if(seen.has(e.id))throw Error('duplicate_study_event');seen.add(e.id);s=apply(s,e)}return s
}
export function append(record:Record,e:Event):Record{
 const s=replay(record);if(record.events.length>=12000||record.events.some(x=>x.id===e.id))throw Error('study_duplicate_or_capacity');
 apply(s,e);return {...record,events:[...record.events,e]}
}
export function waveSummary(a:Assessment){
 if(a.completedAt===null)return null;return {wave:a.wave,formId:a.formId,startedAt:a.startedAt,completedAt:a.completedAt,correct:a.answers.filter(x=>x.correct).length,total:FORM_SIZE,skipped:a.answers.filter(x=>x.answer===null).length,activeMs:a.answers.reduce((n,x)=>n+x.activeMs,0),dose:a.dose}
}
export function exportSummary(s:State){
 return {schema:1,protocol:STUDY_VERSION,formsVersion:FORM_VERSION,participant:s.record.profile.id,band:s.record.profile.band,mode:s.record.profile.mode,arm:s.record.profile.arm,rotation:s.record.profile.rotation,withdrawn:s.withdrawn,waves:s.assessments.flatMap(a=>{const r=waveSummary(a);return r?[r]:[]})}
}
