import type {LearningState} from './state.ts';
import {ITEMS,item} from './content.ts';
import {ACTIVE_IDS} from './graph.ts';
export type Dose=Readonly<{from:number;to:number;activeMs:number;attempts:number;independent:number;correct:number;review:number;hinted:number}>;
/** Only completed P03 practice/review attempts whose entire time interval is inside the window.
 * This is a partial observed dose, never total chess practice or a causal effect. */
export function academyDose(s:LearningState,from:number,to:number):Dose{
 if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<0||to<from)throw Error('invalid_dose_window');
 const a=s.attempts.filter(t=>['practice','review'].includes(t.purpose)&&t.startedAt>=from&&t.endedAt<=to);
 return {from,to,activeMs:a.reduce((n,t)=>n+t.activeMs,0),attempts:a.length,independent:a.filter(t=>t.independent).length,correct:a.filter(t=>t.independent&&t.outcome==='correct').length,review:a.filter(t=>t.purpose==='review').length,hinted:a.filter(t=>t.hints>0).length}
}
export function validateDose(d:Dose,from:number,to:number):void{
 if(!d||d.from!==from||d.to!==to||![d.activeMs,d.attempts,d.independent,d.correct,d.review,d.hinted].every(n=>Number.isSafeInteger(n)&&n>=0)||d.independent>d.attempts||d.correct>d.independent||d.review>d.attempts||d.hinted>d.attempts||d.activeMs>d.attempts*4*3600000)throw Error('invalid_dose')
}
export function skillEvidence(s:LearningState){
 return ACTIVE_IDS.map(id=>{
  const a=s.attempts.filter(t=>item(t.itemId).skill===id),practice=a.filter(t=>t.purpose==='practice'&&t.independent),transfer=a.filter(t=>t.purpose==='transfer'&&t.firstExposure);
  return {id,practice:practice.length,correct:practice.filter(t=>t.outcome==='correct').length,transfer:transfer.length,transferCorrect:transfer.filter(t=>t.outcome==='correct').length,content:ITEMS.filter(i=>i.skill===id&&i.partition==='practice').length}
 })
}
/** Monotonic active-time accumulator. No wall-clock or background time.
 * UI checkpoints only after durable commit; negative or invalid clock samples rejected. */
export class ActiveClock{
 #last:number;#active:boolean;#ms=0;
 constructor(now:number,active:boolean){if(!Number.isFinite(now)||now<0)throw Error('invalid_monotonic');this.#last=now;this.#active=active}
 sample(now:number,active=this.#active){if(!Number.isFinite(now)||now<this.#last)throw Error('invalid_monotonic');if(this.#active)this.#ms+=now-this.#last;this.#last=now;this.#active=active;return Math.floor(this.#ms)}
 consume(ms:number){if(!Number.isSafeInteger(ms)||ms<0||ms>Math.floor(this.#ms))throw Error('invalid_clock_consumption');this.#ms-=ms}
}
