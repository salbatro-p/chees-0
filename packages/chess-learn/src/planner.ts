import {ACTIVE_IDS,SKILLS,active,skill} from './graph.ts';
import type {ActiveSkill} from './graph.ts';
import {item} from './content.ts';
import {allStats,eligibleItems,stats} from './state.ts';
import type {LearningState,Purpose} from './state.ts';
export type PlanBlock=Readonly<{type:'review'|'lesson'|'practice'|'mixed'|'play';minutes:number;skill:ActiveSkill;reason:string}>;
export type Plan=Readonly<{budget:number;primary:ActiveSkill;secondary:readonly ActiveSkill[];blocks:readonly PlanBlock[];due:number;reason:string}>;
export function buildPlan(s:LearningState,now:number):Plan{
 const summaries=allStats(s,now);
 const ready=(id:string)=>active(id)&&(stats(s,id,now).qualified||stats(s,id,now).diagnosticCorrect>=2);
 const unlocked=ACTIVE_IDS.filter(id=>skill(id).prerequisites.every(ready));
 const pool=unlocked.length?unlocked:[ACTIVE_IDS[0]];
 const ranked=pool.map(id=>{
  const t=stats(s,id,now),weakness=1-t.alpha/(t.alpha+t.beta),due=Math.min(1,t.due/3);
  const recent=s.attempts.filter(a=>item(a.itemId).skill===id).slice(-5),recurrence=recent.length?recent.filter(a=>a.outcome==='incorrect').length/recent.length:0;
  const match=s.config.goal===id?1:s.config.goal==='foundation'?0.5:0;
  const prereq=Math.min(1,SKILLS.filter(x=>x.prerequisites.includes(id)).length/6);
  const available=eligibleItems(s,'practice',now,id).length+eligibleItems(s,'transfer',now,id).length+eligibleItems(s,'review',now,id).length;
  const priority=.35*weakness+.25*due+.20*recurrence+.10*match+.10*prereq;
  return {id,priority,available};
 }).sort((a,b)=>((b.available>0?1:0)-(a.available>0?1:0))||b.priority-a.priority||ACTIVE_IDS.indexOf(a.id)-ACTIVE_IDS.indexOf(b.id));
 const primary=ranked[0]!.id,secondary=ranked.filter(r=>r.id!==primary&&r.available>0).slice(0,2).map(r=>r.id);
 const due=summaries.reduce((n,t)=>n+t.due,0),budget=s.config.budget,blocks:PlanBlock[]=[];
 const hasFresh=eligibleItems(s,'practice',now,primary).length>0,hasTransfer=eligibleItems(s,'transfer',now,primary).length>0;
 let remaining=budget;
 const add=(type:PlanBlock['type'],minutes:number,id:ActiveSkill,reason:string)=>{if(minutes>0){blocks.push({type,minutes,skill:id,reason});remaining-=minutes}};
 const dueItems=eligibleItems(s,'review',now).slice().sort((a,b)=>s.reviews[a.id]!.dueAt-s.reviews[b.id]!.dueAt);
 if(dueItems.length)add('review',Math.min(15,Math.floor(budget*.22),dueItems.length*2),dueItems[0]!.skill,'أقدم مراجعة مستحقة أولاً.');
 if(!hasFresh&&!hasTransfer){
  add('lesson',Math.min(remaining,Math.max(3,Math.floor(budget*.25))),primary,'راجع المفهوم؛ لا وضعيات جديدة متاحة لهذا المحور الآن.');
  add('play',remaining,primary,'لعب اختياري أو إنهاء الجلسة؛ لا نكرر بنك الاختبار لتصنيع إتقان.');
  return {budget,primary,secondary,blocks,due,reason:'البنك المتاح محدود؛ انتظر المراجعات أو اختر مهارة أخرى يدوياً.'};
 }
 add('lesson',Math.min(8,Math.max(2,Math.floor(budget*.15))),primary,'فكرة قصيرة قبل المحاولة المستقلة.');
 const mixed=Math.min(remaining-1,Math.max(2,Math.round(budget*.2)));
 const play=budget>=30?Math.min(Math.max(0,remaining-mixed-1),Math.round(budget*.2)):0;
 add(hasFresh?'practice':'mixed',Math.max(0,remaining-mixed-play),primary,hasFresh?'محور واحد ذو أولوية حسب الأدلة المتاحة.':'اختبار انتقال في وضعيات لم تُعرض من قبل.');
 if(mixed>0)add('mixed',mixed,secondary[0]??primary,'وضعيات متنوعة أو اختبار انتقال عند الاستعداد.');
 if(play>0)add('play',play,primary,'وقت اختياري للعب غير المساعد؛ لا يقطع النظام المباراة.');
 if(remaining>0)add('practice',remaining,primary,'وقت مرن.');
 return {budget,primary,secondary,blocks,due,reason:stats(s,primary,now).due?'توجد مراجعات وضعف يحتاج استرجاعاً.':'الأولوية حسب المتطلبات والنتائج المستقلة وهدفك، وليست تصنيف Elo.'};
}
export function nextItem(s:LearningState,purpose:Purpose,now:number,id?:ActiveSkill){
 const pool=eligibleItems(s,purpose,now,id);
 if(purpose==='review')return pool.slice().sort((a,b)=>s.reviews[a.id]!.dueAt-s.reviews[b.id]!.dueAt||a.id.localeCompare(b.id))[0]??null;
 if(purpose==='diagnostic'&&id===undefined){return pool.find(i=>stats(s,i.skill,now).diagnostic===0)??pool[0]??null}
 return pool[0]??null;
}
