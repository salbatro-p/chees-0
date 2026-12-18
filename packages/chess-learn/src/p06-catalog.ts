import {canonicalFen,INITIAL_FEN,replayFen,replayLine} from '../../chess-domain/src/rules.ts';
import type {Color} from '../../chess-domain/src/rules.ts';
import type {ProofGoal} from './p06-proof.ts';
export type Category='endgame'|'opening'|'scenario';
type Base={id:string;category:Category;title:string;summary:string;hint:string;fen:string;side:Color;level:'أساسي'|'متوسط'|'متقدم';skill:string};
export type Exact=Base&{mode:'proof';goal:ProofGoal;plies:number};
export type Opening=Base&{mode:'opening';category:'opening';turns:number;lines:readonly {title:string;uci:readonly string[]}[];criteria:readonly ('center'|'develop1'|'develop2'|'castle'|'challenge'|'slav')[]};
export type Sparring=Base&{mode:'engine';category:'scenario';turns:number;goal:'mate'|'draw-or-win'};
export type LabLesson=Exact|Opening|Sparring;
function exact(id:string,title:string,summary:string,hint:string,fen:string,goal:ProofGoal,plies:number,skill:string,category:'endgame'|'scenario'='endgame'):Exact{return {id,category,mode:'proof',title,summary,hint,fen:canonicalFen(fen),side:fen.split(' ')[1] as Color,goal,plies,level:plies===1?'أساسي':plies===3?'متوسط':'متقدم',skill}}
function opening(id:string,title:string,summary:string,hint:string,pre:string,lines:readonly {title:string;uci:string}[],criteria:Opening['criteria']):Opening{
 const fen=replayFen(INITIAL_FEN,pre.split(' ')),side=fen.split(' ')[1] as Color;
 const variants=lines.map(l=>({title:l.title,uci:l.uci.split(' ')}));for(const l of variants)replayLine(fen,l.uci);
 return {id,category:'opening',mode:'opening',title,summary,hint,fen,side,level:'متوسط',turns:4,lines:variants,criteria,skill:'O01'}
}
function engine(id:string,title:string,summary:string,hint:string,fen:string,turns:number,goal:Sparring['goal']):Sparring{return {id,category:'scenario',mode:'engine',title,summary,hint,fen:canonicalFen(fen),side:fen.split(' ')[1] as Color,turns,goal,level:'متقدم',skill:'S07'}}
export const CATALOG:readonly LabLesson[]=[
 exact('E01','الوزير: الحصار النهائي','حقق المات في نقلة واحدة؛ الملك يدعم الوزير.','افحص مربعات هروب الملك قبل إعطاء الكش.','7k/8/5KQ1/8/8/8/8/8 w - - 0 1','mate',1,'F08'),
 exact('E02','الوزير: تقليص المساحة','حقق المات في نقلتين على الأكثر مهما كان الرد.','قلّص مساحة الملك أولاً؛ لا تتركه في ردب.','8/8/7Q/8/8/2K5/8/1k6 w - - 0 1','mate',3,'F08'),
 exact('E03','الوزير: شبكة الحافة','جهّز المات في نقلتين حتى مع تعدد خيارات الدفاع.','قرّب الملك لحراسة المربعات المحيطة.','1k6/8/8/K6Q/8/8/8/8 w - - 0 1','mate',3,'F08'),
 exact('E04','الرخ: صف المات','حقق المات دون وضع الرخ تحت الأخذ.','ملكك يغطي مربعات الهروب؛ الرخ يغطي الصف.','7k/8/6K1/8/8/8/8/R7 w - - 0 1','mate',1,'E02'),
 exact('E05','الرخ: تعاون الملك','حقق المات في ثلاث نقلات على الأكثر.','احصر ملك الخصم ثم قرّب ملكك؛ انتبه لردب.','7k/8/5K2/8/8/8/8/6R1 w - - 0 1','mate',5,'E02'),
 exact('E06','بيدق الحافة: ترقية آمنة','رقِّ إلى وزير أو رخ بحيث لا يستطيع الخصم أخذ القطعة فوراً، ولا يحدث ردب.','افحص صف الترقية والرد القانوني التالي.','8/P7/8/8/8/8/6k1/4K3 w - - 0 1','secure-promotion',1,'F05'),
 exact('E07','الملك يحمي البيدق','نفّذ ترقية آمنة في نقلة واحدة.','ليس المطلوب نوعاً واحداً من القطعة؛ افحص كل خيار.','8/3P4/4K3/8/8/8/7k/8 w - - 0 1','secure-promotion',1,'F05'),
 exact('E08','الترقية بالأسود','تدرّب من الجانب الأسود؛ حقق ترقية آمنة إلى وزير أو رخ.','الأسود يترقى في الصف الأول.','8/8/8/8/8/4k3/7p/K7 b - - 0 1','secure-promotion',1,'F05'),
 exact('E09','الدفاع: إزالة آخر بيدق','حقق تعادلاً مثبتاً بالمادة في نقلة واحدة.','هل يستطيع الملك أخذ البيدق من دون أن يدخل في كش؟','8/8/4k3/8/8/4p3/4K3/8 w - - 0 1','draw',1,'F06'),
 exact('E10','الدفاع بالملك النشط','أوقف بيدق الخصم بتحقيق وضعية تعادل بالمادة.','افحص مربع البيدق والملك البعيد.','8/8/8/3Kp3/8/8/8/7k w - - 0 1','draw',1,'F06'),
 exact('E11','الدفاع الأسود','حقق تعادلاً مثبتاً بالمادة.','الملك لا يدخل مربعاً مهدداً حتى عند الأخذ.','8/8/8/8/3kP3/8/8/K7 b - - 0 1','draw',1,'F06'),
 exact('E12','سباق الترقية','ادفع البيدق إلى ترقية آمنة في نقلتين مهما كان رد الملك.','احسب مسافة الملك المدافع إلى مربع الترقية قبل التأخير.','8/8/3P4/3K4/8/8/5k2/8 w - - 0 1','secure-promotion',3,'E08'),
 exact('E13','سباق الترقية بالأسود','حقق ترقية آمنة في نقلتين رغم تحرك ملك الخصم.','راقب مربع الترقية واتجاه بيدق الأسود.','8/8/8/8/4k3/6p1/8/K7 b - - 0 1','secure-promotion',3,'E08'),
 exact('E14','الدفاع: اعتراض بيدق مار','حقق التعادل المثبت خلال نقلتين رغم محاولة الخصم الإفلات.','احسب مسار البيدق ومربعات الاعتراض، لا تركض مباشرة لمربع الترقية.','3k4/8/8/8/1p6/8/2K5/8 w - - 0 1','draw',3,'E08'),
 opening('O01','الإيطالية','طوّر حصاناً وفيلاً، ثم أمّن الملك بالتبييت مع مركز قائم.','طوّر القطع الخفيفة إلى مربعات نشطة قبل جولات الوزير.','e2e4 e7e5',[{title:'الفيل الإيطالي',uci:'g1f3 b8c6 f1c4 f8c5 e1g1 g8f6 d2d3'},{title:'الحصانان',uci:'g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1'}],['center','develop2','castle']),
 opening('O02','جامبيت الوزير المرفوض','درّب الضغط على المركز وتطوير قطعتين؛ لا يلزم تطابق خط محدد.','استخدم بيدق c للمنافسة على المركز، ثم طوّر الحصان والفيل.','d2d4 d7d5',[{title:'التثبيت',uci:'c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3'},{title:'تطوير هادئ',uci:'c2c4 e7e6 g1f3 g8f6 b1c3 f8e7 c1f4'}],['center','develop2']),
 opening('O03','نظام لندن','حافظ على وجود مركزي وطوّر قطعتين خفيفتين.','الفيل على f4 مثال لخطة؛ يتغير المكان حسب رد الخصم.','d2d4 d7d5',[{title:'بنية كلاسيكية',uci:'g1f3 g8f6 c1f4 e7e6 e2e3 f8d6 f1d3'},{title:'تطوير مرن',uci:'c1f4 g8f6 g1f3 c7c5 e2e3 b8c6 f1e2'}],['center','develop2']),
 opening('O04','كارو-كان بالأسود','نافس مركز الأبيض ببيدق d، وطوِّر قطعة خفيفة واحدة على الأقل.','الهدف مقاومة المركز، لا حفظ الترتيب وحده.','e2e4 c7c6 d2d4',[{title:'الفرع الكلاسيكي',uci:'d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6'},{title:'التقدم',uci:'d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 g8e7'}],['challenge','develop1']),
 opening('O05','الدفاع الصقلي','نافس المركز بحركة بيدق مركزية أو أخذ d4، وطوّر قطعة خفيفة.','ضع الحصان في اللعب ولا تكرر نقلات القطع بلا سبب.','e2e4 c7c5 g1f3',[{title:'نايدورف تمهيدي',uci:'d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6'},{title:'تطوير مبكر',uci:'b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5'}],['challenge','develop1']),
 opening('O06','الدفاع السلافي','ادعم بيدق d5 ببيدق c وطوّر قطعتين خفيفتين.','اجمع بين دعم المركز وتطوير القطع قبل التوسع.','d2d4 d7d5 c2c4',[{title:'الأخذ على c4',uci:'c7c6 b1c3 g8f6 g1f3 d5c4 a2a4 c8f5'},{title:'بنية متماسكة',uci:'c7c6 g1f3 g8f6 b1c3 e7e6 e2e3 b8d7'}],['slav','develop2']),
 exact('S01','هجوم الصف الخلفي','نفّذ ماتاً فورياً على الملك المحصور ببيدقاته.','افحص الصف الثامن ومربعات هروب الملك.','6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1','mate',1,'T08','scenario'),
 exact('S02','رخّان وخط مفتوح','أي مات قانوني في نقلة واحدة يحقق الهدف.','هناك أكثر من رخ يمكنه تنفيذ المات.','6k1/5ppp/8/8/8/8/5PPP/2RR2K1 w - - 0 1','mate',1,'T08','scenario'),
 engine('S03','تحويل تفوق الوزير','العب ضد Stockfish: حقق ماتاً خلال 25 نقلة لك.','استعمل الوزير لتقليص المستطيل، ثم قرّب الملك؛ احذر الردب.','8/8/3k4/8/8/4K3/2Q5/8 w - - 0 1',25,'mate'),
 engine('S04','تحويل تفوق الرخ','العب بالأسود ضد Stockfish: حقق ماتاً خلال 35 نقلة لك.','استعمل الرخ لحصر الملك وتوقيت المعارضة؛ لا تترك رخك للأخذ.','8/8/3k4/8/8/4K3/8/2r5 b - - 0 1',35,'mate'),
 engine('S05','قوة الرخين','نفّذ المات الفعلي ضد Stockfish خلال 20 نقلة لك.','استعمل حاجزين متناوبين، مع إبقاء الرخين آمنين.','8/8/4k3/8/8/4K3/1R6/R7 w - - 0 1',20,'mate'),
 engine('S06','تحويل بيدق مار','حوّل تفوق البيدق إلى مات فعلي ضد Stockfish خلال 40 نقلة لك.','استخدم الملك لحماية البيدق، ثم لا تتعجل بعد الترقية.','k7/8/4K3/4P3/8/8/8/8 w - - 0 1',40,'mate')
];
export const lesson=(id:string):LabLesson=>{const l=CATALOG.find(x=>x.id===id);if(!l)throw Error('unknown_lab_lesson');return l};
export const labels:Record<Category,string>={endgame:'النهايات',opening:'الافتتاحيات',scenario:'المواقف التطبيقية'};
