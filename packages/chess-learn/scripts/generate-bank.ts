import {Chess} from 'chess.js';
import {writeFileSync} from 'node:fs';
import {canonicalFen,readPosition,INITIAL_FEN} from '../../chess-domain/src/rules.ts';
import type {Color,Square,Promotion} from '../../chess-domain/src/rules.ts';
import {deadByMaterial,deadByForcedProof} from '../../chess-domain/src/adjudication.ts';
import {ACTIVE_IDS} from '../src/graph.ts';
import type {ActiveSkill} from '../src/graph.ts';
import {proveObjective} from '../src/objectives.ts';
import type {Goal} from '../src/objectives.ts';
import {fingerprint} from '../src/fingerprint.ts';
import type {Item,Partition} from '../src/content-types.ts';
type Candidate={fen:string;goal:Goal;motif:string;history?:string[]};
function rng(seed:number){let n=seed>>>0;return (limit:number)=>{n^=n<<13;n^=n>>>17;n^=n<<5;return (n>>>0)%limit}}
const squares=Array.from({length:64},(_,i)=>('abcdefgh'[i%8]+String(Math.floor(i/8)+1)) as Square);
const items:Item[]=[],seen=new Set<string>();
const parts:readonly Partition[]=['diagnostic','diagnostic',...Array<Partition>(12).fill('practice'),...Array<Partition>(5).fill('transfer')];
const gameKinds=['p','n','b','r','q','k'] as const;
function legalGame(id:ActiveSkill,slot:number,rand:ReturnType<typeof rng>):Candidate|null{
 const g=new Chess(),history:string[]=[];
 const mode=(['king','capture','block','any'] as const)[slot%4]!;
 for(let ply=0;ply<100;ply++){
  const moves=g.moves({verbose:true});if(!moves.length)break;
  if(ply>=8&&ply%2===slot%2){
   let goal:Goal|null=null;
   if(id==='F01'&&!g.isCheck()){
    const piece=gameKinds[slot%6]!,pool=moves.filter(m=>m.piece===piece);
    if(pool.length)goal={kind:'legal_from',from:pool[rand(pool.length)]!.from};
   }else if(id==='F02'&&!g.isCheck()&&moves.some(m=>m.isCapture()))goal={kind:'safe_capture'};
   else if(id==='F03'&&g.isCheck())goal={kind:'escape',mode};
   if(goal){
    try{const fen=canonicalFen(g.fen());proveObjective(fen,goal);return {fen,goal,motif:id==='F01'?'legal-'+gameKinds[slot%6]:id==='F02'?'safe-immediate-capture':'escape-'+mode,history:history.slice()}}catch{}
   }
  }
  const forcing=moves.filter(m=>m.san.includes('+')||m.isCapture()),pool=forcing.length&&rand(4)<2?forcing:moves;
  const m=pool[rand(pool.length)]!;g.move(m.lan);history.push(m.lan);
 }
 return null;
}
type Pieces=Record<string,string>;
function fenOf(p:Pieces,turn:Color='w',rights='-',ep='-'){
 const rows=[];for(let r=8;r>=1;r--){let row='',empty=0;for(const f of 'abcdefgh'){const k=p[f+r];if(k){if(empty)row+=empty;empty=0;row+=k}else empty++}if(empty)row+=empty;rows.push(row)}
 return rows.join('/')+' '+turn+' '+rights+' '+ep+' 0 1';
}
function flip(p:Pieces){return Object.fromEntries(Object.entries(p).map(([s,v])=>[s[0]+String(9-Number(s[1])),v===v.toUpperCase()?v.toLowerCase():v.toUpperCase()]))}
const castleMotifs=[
 ['short','open'],['long','checked_rook'],['short','blocked_near'],['long','open'],
 ['short','no_right'],['long','through_bishop'],['short','rook_attacked'],['long','blocked_far'],
 ['short','dest_knight'],['long','irrelevant_attack'],['short','through_rook'],['long','dest_bishop'],
 ['short','dest_rook'],['long','no_right'],['short','irrelevant_attack'],['long','rook_attacked'],
 ['short','through_knight'],['long','through_rook'],['short','dest_bishop']
] as const;
function castle(slot:number,rand:ReturnType<typeof rng>):Candidate{
 const [wing,motif]=castleMotifs[slot]!,short=wing==='short',color=slot%2?'b':'w';
 let p:Pieces={e1:'K',[short?'h1':'a1']:'R',[short?'b8':'g8']:'k'};
 let rights=short?'K':'Q';
 switch(motif){
 case 'checked_rook':p.e4='r';break;
 case 'blocked_near':p[short?'f1':'d1']='N';break;
 case 'blocked_far':p[short?'g1':'b1']='B';break;
 case 'through_bishop':p[short?'g2':'e2']='b';break;
 case 'dest_bishop':p[short?'h2':'b2']='b';break;
 case 'through_rook':p[short?'f4':'d4']='r';break;
 case 'dest_rook':p[short?'g4':'c4']='r';break;
 case 'through_knight':p[short?'h2':'b2']='n';break;
 case 'dest_knight':p[short?'h3':'b3']='n';break;
 case 'rook_attacked':p[short?'h4':'a4']='r';break;
 case 'irrelevant_attack':p[short?'d4':'b4']='r';break;
 case 'no_right':rights='-';break;
 }
 // A different, fixed seed supporting pawn placement gives visual context without changing the castle predicate.
 const free=['a2','b3','c3','f3','g2','h3'].filter(s=>!p[s]);p[free[rand(free.length)]!]='P';
 if(color==='b'){p=flip(p);rights=rights.toLowerCase()}
 const fen=canonicalFen(fenOf(p,color,rights));
 const expected=['open','rook_attacked','irrelevant_attack'].includes(motif);
 const proof=proveObjective(fen,{kind:'castle',wing});
 if((proof.answers[0]==='yes')!==expected)throw Error('castle motif mismatch '+motif);
 return {fen,goal:expected&&slot%3===0?{kind:'castle_move',wing}:{kind:'castle',wing},motif:'castle-'+wing+'-'+motif};
}
function pawn(slot:number,rand:ReturnType<typeof rng>):Candidate{
 const color=slot%2?'b':'w';
 let p:Pieces,goal:Goal,ep='-',motif:string;
 if(slot%3!==1){
  const file=rand(8),f='abcdefgh'[file]!, capture=slot%4===0,promos=['q','n','r','b'] as const,piece=promos[slot%4]!;
  const wk=(file<4?'h':'a')+String(2+rand(4)),bk=(file<4?'h':'a')+String(7+rand(2));
  p={[f+'7']:'P',[wk]:'K',[bk]:'k'};
  if(Object.keys(p).length!==3)throw Error('pawn overlap');
  if(capture){const target='abcdefgh'[file===7?6:file+1]!;p[f+'8']='r';p[target+'8']='n'}
  // A separate piece establishes different material contexts.
  const additions=['B','n','r','N','P','p','R'] as const;
  const free=squares.filter(s=>!p[s]&&/[2345]$/.test(s));p[free[rand(free.length)]!]=additions[slot%additions.length]!;
  goal={kind:'promotion',piece};motif='promotion-'+piece+'-'+(capture?'capture':'advance')+'-'+slot;
 }else{
  const file=rand(6)+1,dir=slot%2?-1:1,other=file+dir,a='abcdefgh'[file]!,b='abcdefgh'[other]!;
  p={a1:'K',h8:'k',[a+'5']:'P',[b+'5']:'p'};ep=b+'6';
  if(slot%4===0)p.d2='R';else if(slot%4===1)p.c3='n';else if(slot%4===2)p.g2='B';else p.f7='p';
  goal={kind:'ep'};motif='ep-'+slot;
 }
 if(color==='b'){p=flip(p);if(ep!=='-')ep=ep[0]+String(9-Number(ep[1]))}
 return {fen:canonicalFen(fenOf(p,color,'-',ep)),goal,motif};
}
function edgePosition(slot:number,rand:ReturnType<typeof rng>,classification:boolean):Candidate|null{
 const desired=classification?(['mate','stalemate','dead_material','ongoing'] as const)[slot%4]!:'mate_one';
 const color=slot%2?'b':'w';
 // Compose a defender king close to an edge; attacking king within 2–4 squares.
 const edge=squares.filter(s=>'ah'.includes(s[0]!)||'18'.includes(s[1]!));
 const bk=edge[rand(edge.length)]!,bx=bk.charCodeAt(0)-97,by=Number(bk[1])-1;
 const dist=(s:string)=>Math.max(Math.abs(s.charCodeAt(0)-97-bx),Math.abs(Number(s[1])-1-by));
 const near=squares.filter(s=>dist(s)>=2&&dist(s)<=4),wk=near[rand(near.length)]!;
 let p:Pieces={[bk]:'k',[wk]:'K'};
 const materials=desired==='dead_material'?['','B','N']:desired==='stalemate'||desired==='mate'?['Q','R','QR','RB','QN','QP','RR']:['Q','R','QR','RB','QN','QP','RR','BN','QBP'];
 const material=materials[slot%materials.length]!;
 for(const piece of material){
  const pool=squares.filter(s=>!p[s]&&dist(s)<=4&&(piece!=='P'||!/[18]$/.test(s)));
  if(!pool.length)return null;p[pool[rand(pool.length)]!]=piece;
 }
 // Compose as White-to-move for mate one; classify mate/stalemate/dead as Black to move.
 let turn:Color=desired==='mate_one'||desired==='ongoing'?'w':'b';
 if(color==='b'){p=flip(p);turn=turn==='w'?'b':'w'}
 const fen=canonicalFen(fenOf(p,turn)),pos=readPosition(fen);
 if(classification){
  const actual=pos.checkmate?'mate':pos.stalemate?'stalemate':deadByMaterial(pos)?'dead_material':'ongoing';
  if(actual!==desired||(actual==='ongoing'&&deadByForcedProof(pos)))return null;
 }else if(!pos.legal.some(m=>m.san.endsWith('#')))return null;
 return {fen,goal:classification?{kind:'classify'}:{kind:'mate_one'},motif:desired+'-'+material+'-'+slot};
}
for(const [si,id] of ACTIVE_IDS.entries()){
 for(const [slot,partition] of parts.entries()){
  let added=false;
  // Each retry uses a fresh deterministic seed. Partitions and source game IDs never overlap.
  for(let attempt=0;attempt<20000;attempt++){
   const seed=(0x51c733+si*1000003+slot*30001+attempt)>>>0,rand=rng(seed);
   try{
    const c=id==='F01'||id==='F02'||id==='F03'?legalGame(id,slot,rand):id==='F04'?castle(slot,rand):id==='F05'?pawn(slot,rand):edgePosition(slot,rand,id==='F06');
    if(!c)continue;const key=fingerprint(c.fen);if(seen.has(key))continue;
    const proof=proveObjective(c.fen,c.goal);seen.add(key);
    const item:Item={id:id+'-'+partition[0]+String(slot+1).padStart(2,'0'),version:1,skill:id,partition,family:id+'-root-'+String(slot+1).padStart(2,'0'),fen:c.fen,goal:c.goal,proof,difficulty:slot%3===0?'basic':'applied',reviewStatus:'machine-verified-candidate',provenance:{kind:c.history?'seeded-legal-game':'original-composed',seed,motif:c.motif,...(c.history?{history:c.history}:{})}};
    items.push(item);added=true;break;
   }catch{/* Candidate rejects are expected; no unverified item published. */}
  }
  if(!added)throw Error('could_not_build '+id+' slot '+slot+' '+partition);
 }
 console.log('Generated',id,items.filter(i=>i.skill===id).length);
}
writeFileSync('packages/chess-learn/data/items.json',JSON.stringify({schema:1,version:'p03-bank-v1',status:'internal-machine-verified-candidate',items},null,2)+'\n');
console.log('items',items.length);
