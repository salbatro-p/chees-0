import blueprint from '../../../docs/blueprint/02_CURRICULUM_SKILL_GRAPH.json' with {type:'json'};
export type Skill=Readonly<{id:string;stage:string;domain:string;title_ar:string;prerequisites:readonly string[];objective_ar:string;assessment:Readonly<{min_unassisted_new:number;rolling_correct_target:number;transfer_test_min_correct:number;transfer_test_total:number;review_intervals_days:readonly number[]}>}>;
export const ACTIVE_IDS=['F01','F02','F03','F04','F05','F06','F07'] as const;
export type ActiveSkill=typeof ACTIVE_IDS[number];
export const SKILLS:readonly Skill[]=Object.freeze(blueprint.skills.map(s=>Object.freeze({...s,prerequisites:Object.freeze([...s.prerequisites]),assessment:Object.freeze({...s.assessment,review_intervals_days:Object.freeze([...s.assessment.review_intervals_days])})})));
export const skill=(id:string):Skill=>{const found=SKILLS.find(s=>s.id===id);if(!found)throw Error('unknown_skill:'+id);return found};
export const active=(id:string):id is ActiveSkill=>(ACTIVE_IDS as readonly string[]).includes(id);
export function validateGraph(nodes:readonly Skill[]):readonly string[]{
 const errors:string[]=[],map=new Map<string,Skill>();
 for(const s of nodes){if(map.has(s.id))errors.push('duplicate:'+s.id);map.set(s.id,s);const a=s.assessment;if(!Number.isInteger(a.min_unassisted_new)||a.min_unassisted_new<1||a.rolling_correct_target<=0||a.rolling_correct_target>1||a.transfer_test_min_correct<1||a.transfer_test_min_correct>a.transfer_test_total||!a.review_intervals_days.length||a.review_intervals_days.some((d,i)=>!Number.isInteger(d)||d<1||(i>0&&d<=a.review_intervals_days[i-1]!)))errors.push('assessment:'+s.id)}
 const seen=new Set<string>(),path=new Set<string>();
 function visit(id:string){if(path.has(id)){errors.push('cycle:'+id);return}if(seen.has(id))return;const s=map.get(id);if(!s){errors.push('missing:'+id);return}path.add(id);for(const p of s.prerequisites)visit(p);path.delete(id);seen.add(id)}
 for(const s of nodes)visit(s.id);
 return errors;
}
