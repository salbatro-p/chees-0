import {canonicalFen,readPosition,applyLegalMove,parseUci,castleAudit} from '../../chess-domain/src/rules.ts';
import type {Position,Square,Promotion} from '../../chess-domain/src/rules.ts';
import {deadByMaterial} from '../../chess-domain/src/adjudication.ts';
export type Goal=
 |{kind:'legal_from';from:Square}
 |{kind:'safe_capture'}
 |{kind:'escape';mode:'king'|'capture'|'block'|'any'}
 |{kind:'castle';wing:'short'|'long'}
 |{kind:'castle_move';wing:'short'|'long'}
 |{kind:'promotion';piece:Promotion}
 |{kind:'ep'}
 |{kind:'classify'}
 |{kind:'mate_one'};
export type Answer=Readonly<{kind:'move';uci:string}|{kind:'choice';value:string}>;
export type Proof=Readonly<{answers:readonly string[];prompt:string;hint:string;hint2:string;rationale:string;mode:'move'|'choice';choices?:readonly {value:string;label:string}[]}>;
const pieceNames={q:'وزير',r:'رخ',b:'فيل',n:'حصان',k:'ملك',p:'بيدق'} as const;
const castleUci=(p:Position,wing:'short'|'long')=>'e'+(p.turn==='w'?'1':'8')+(wing==='short'?'g':'c')+(p.turn==='w'?'1':'8');
const options=[{value:'mate',label:'كش مات'},{value:'stalemate',label:'ردب (تعادل)'},{value:'dead_material',label:'تعادل مثبت بالمادة'},{value:'ongoing',label:'المباراة مستمرة'}] as const;
export function proveObjective(fen:string,goal:Goal):Proof{
 const p=readPosition(canonicalFen(fen)),moves=p.legal,from=(s:Square)=>p.pieces.find(x=>x.square===s);
 function result(ans:string[],prompt:string,hint:string,hint2:string,rationale:string):Proof{
  if(!ans.length)throw Error('no_solution:'+goal.kind);
  return {mode:'move',answers:[...new Set(ans)].sort(),prompt,hint,hint2,rationale};
 }
 switch(goal.kind){
 case 'legal_from':{
  const piece=from(goal.from);if(!piece||piece.color!==p.turn)throw Error('invalid_source');
  return result(moves.filter(m=>m.from===goal.from).map(m=>m.uci),
   'اختر نقلة قانونية: '+pieceNames[piece.type]+' على '+goal.from+'.',
   'ركز على القطعة المحددة وطريقة حركتها.','تفقد الحواجز والقطع الصديقة وسلامة الملك.','كل حركة قانونية للقطعة المحددة مقبولة؛ لا يجوز ترك الملك في كش.');
 }
 case 'safe_capture':{
  if(p.check)throw Error('capture_fixture_in_check');
  const safe=moves.filter(m=>m.san.includes('x')).filter(m=>{
   const a=applyLegalMove(p.fen,parseUci(m.uci));return a.ok&&!a.position.legal.some(r=>r.to===m.to&&r.san.includes('x'));
  });
  return result(safe.map(m=>m.uci),'خذ قطعة خصم دون استرداد مباشر على مربع الأخذ.','ابحث عن قطع يمكن أخذها الآن.','تخيل رد الخصم: هل يستطيع الأخذ على المربع نفسه؟','الحل يقبل كل أخذ قانوني لا يسمح بأخذ القطعة الآخذة على مربعها فوراً؛ لا يثبت أن النقلة أفضل استراتيجياً أو آمنة من تهديدات أخرى.');
 }
 case 'escape':{
  if(!p.check)throw Error('not_in_check');
  const m=moves.filter(m=>goal.mode==='any'||(goal.mode==='king'&&from(m.from)?.type==='k')||(goal.mode==='capture'&&m.san.includes('x'))||(goal.mode==='block'&&from(m.from)?.type!=='k'&&!m.san.includes('x')));
  const text={king:'حرّك الملك للخروج من الكش.',capture:'اخرج من الكش بواسطة الأخذ.',block:'اخرج من الكش بحجب خط الهجوم دون أخذ.',any:'اخرج من الكش بأي نقلة قانونية.'}[goal.mode];
  return result(m.map(m=>m.uci),text,'حدد القطعة التي تهدد الملك.','افحص هروب الملك أو أخذ المهاجم أو حجب الخط حسب المطلوب.','الرد المقبول قانوني ويحقق نوع الدفاع المطلوب؛ الحركة التي تترك الملك تحت الكش مرفوضة.');
 }
 case 'castle':{
  const u=castleUci(p,goal.wing),yes=moves.some(m=>m.uci===u),wing=goal.wing==='short'?'القصير':'الطويل';
  const reasons={missing_right:'حق التبييت غير محفوظ',blocked:'توجد قطعة في المسار',check:'الملك في كش',cross_attacked:'مربع العبور مهدد',destination_attacked:'مربع الوصول مهدد',other_illegal:'الحكم القانوني يرفض التبييت'};
  return {mode:'choice',choices:[{value:'yes',label:'نعم، قانوني'},{value:'no',label:'لا، غير قانوني'}],answers:[yes?'yes':'no'],prompt:'هل التبييت '+wing+' قانوني الآن للطرف صاحب الدور؟',hint:'التبييت يحتاج حقاً محفوظاً ومساراً خالياً.',hint2:'افحص كش الملك والمربع الذي يعبره والمربع الذي يصل إليه.',rationale:yes?'حق التبييت محفوظ والمسار المطلوب صالح والملك لا يبدأ أو يعبر أو ينتهي في كش.':'التبييت غير قانوني هنا: '+castleAudit(p.fen,goal.wing).map(r=>reasons[r]).join('، ')+'.'};
 }
 case 'castle_move':return result(moves.filter(m=>m.uci===castleUci(p,goal.wing)).map(m=>m.uci),'نفذ التبييت '+(goal.wing==='short'?'القصير':'الطويل')+' بتحريك الملك.','التبييت يبدأ بحركة الملك مربعين.','اختر الملك ثم مربع وصوله، وسينقل الرخ وفق القاعدة.','التبييت هنا قانوني، والملك يتحرك مربعين والرخ ينتقل إلى المربع المقابل.');
 case 'promotion':return result(moves.filter(m=>m.promotion===goal.piece).map(m=>m.uci),'رقِّ بيدقاً إلى '+pieceNames[goal.piece]+'.','ابحث عن بيدق على الصف قبل الأخير.','بعد نقلة البيدق اختر نوع القطعة المطلوب، لا الوزير تلقائياً.','عند وصول البيدق للصف الأخير يجب اختيار قطعة من وزير أو رخ أو فيل أو حصان؛ المطلوب هنا '+pieceNames[goal.piece]+'.');
 case 'ep':{
  const ep=p.fen.split(' ')[3];
  return result(moves.filter(m=>m.to===ep&&from(m.from)?.type==='p'&&m.san.includes('x')&&!from(m.to)).map(m=>m.uci),'نفذ الأخذ بالتجاوز (En passant).','راجع مربع فرصة الأخذ بالتجاوز المبين تحت الرقعة.','البيدق يأخذ قطرياً إلى مربع فارغ، ويزال بيدق الخصم الذي تحرك خطوتين.','الأخذ بالتجاوز فرصة فورية قانونية فقط بعد حركة البيدق خطوتين، بشرط عدم كشف الملك.');
 }
 case 'classify':{
  const value=p.checkmate?'mate':p.stalemate?'stalemate':deadByMaterial(p)?'dead_material':'ongoing';
  // Only verified material-dead and straightforward nonterminal compositions enter this corpus.
  const rationale={mate:'الملك في كش ولا توجد نقلة قانونية.',stalemate:'ليس الملك في كش ولا توجد نقلة قانونية، فالنتيجة تعادل.',dead_material:'هذه حالة مثبتة بالمادة يستحيل فيها المات لكلا الطرفين.',ongoing:'يوجد رد قانوني ولا تنطبق حالات المات أو الردب أو التعادل المادي المثبت هنا.'}[value];
  return {mode:'choice',answers:[value],choices:options,prompt:'ما حالة المباراة في هذه الوضعية؟',hint:'افحص أولاً هل الملك في كش.',hint2:'هل توجد نقلة قانونية؟ هل المادة المتبقية كافية لإمكانية المات؟',rationale};
 }
 case 'mate_one':return result(moves.filter(m=>m.san.endsWith('#')).map(m=>m.uci),'حقق كش مات بنقلة واحدة.','حدد مربعات هروب ملك الخصم.','افحص نقلات الكش واختر ما يمنع كل دفاع قانوني.','كل نقلة تحقق كش مات فوراً مقبولة، وليس بالضرورة نقلة واحدة فحسب.');
 }
}
export function grade(proof:Proof,answer:Answer):boolean{
 if(answer.kind!==proof.mode)return false;
 const v=answer.kind==='move'?answer.uci:answer.value;
 return proof.answers.includes(v);
}
