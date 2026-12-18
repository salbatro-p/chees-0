import { Chess } from 'chess.js';
import type { Color, Position } from './rules.ts';
import { INITIAL_FEN, opposite, parseUci, readPosition } from './rules.ts';
function shade(s:string):number{return (s.charCodeAt(0)+Number(s[1]))%2}
// Sufficient conditions only: never decide that two knights versus a bare king is dead.
export function impossibleByMaterial(p:Position,side:Color):boolean{
 const own=p.pieces.filter(x=>x.color===side&&x.type!=='k'),others=p.pieces.filter(x=>x.color!==side&&x.type!=='k');
 if(own.length===0)return true;
 if(own.length===1&&['b','n'].includes(own[0]!.type)&&others.length===0)return true;
 const all=[...own,...others];
 return all.every(x=>x.type==='b')&&all.every(x=>shade(x.square)===shade(all[0]!.square));
}
export const deadByMaterial=(p:Position)=>impossibleByMaterial(p,'w')&&impossibleByMaterial(p,'b');
// Bounded proof: every legal continuation must reach known dead material or stalemate.
// Stops conservatively on high branching, depth or budget; never infers a draw from failure.
export function deadByForcedProof(p:Position):boolean{
 let budget=24;
 function prove(pos:Position,depth:number):boolean{
  if(pos.checkmate)return false;
  if(pos.stalemate||deadByMaterial(pos))return true;
  if(depth===0||pos.legal.length>2||--budget<0)return false;
  return pos.legal.every(m=>{
   const g=new Chess(pos.fen);g.move(m.uci);return prove(readPosition(g.fen()),depth-1);
  });
 }
 return prove(p,4);
}
type Repetition=Readonly<Record<string,number>>;
const key=(g:Chess)=>g.fen().split(' ').slice(0,4).join(' ');
export function verifyMateWitness(fen:string,side:Color,ucis:readonly string[],history?:Repetition):boolean{
 if(ucis.length>100)return false;
 try{const g=new Chess(fen),counts={...(history??{[key(g)]:1})};
 for(const u of ucis){
  if(g.isCheckmate()||g.isStalemate()||g.isInsufficientMaterial()||Number(g.fen().split(' ')[4])>=150||(counts[key(g)]??0)>=5)return false;
  g.move(parseUci(u));const k=key(g);counts[k]=(counts[k]??0)+1;
 }
 return g.isCheckmate()&&g.turn()===opposite(side)}catch{return false}
}
export type Capability={kind:'impossible';reason:'material'}|{kind:'possible';witness:string[]}|{kind:'unknown'};
// A constructive, bounded *cooperative* legal search, not adversarial engine evaluation.
// Unknown never silently becomes a win. Search budget is deterministic.
export function mateCapability(p:Position,side:Color,budget=240,history?:Repetition):Capability{
 if(impossibleByMaterial(p,side))return {kind:'impossible',reason:'material'};
 const start=new Chess(INITIAL_FEN);
 const opening=side==='b'?['f2f3','e7e5','g2g4','d8h4']:['e2e4','e7e5','f1c4','b8c6','d1h5','g8f6','h5f7'];
 for(let i=0;i<opening.length;i++){
  if(start.fen().split(' ').slice(0,4).join(' ')===p.fen.split(' ').slice(0,4).join(' ')){
   const witness=opening.slice(i);if(verifyMateWitness(p.fen,side,witness,history))return {kind:'possible',witness};
  }
  start.move(parseUci(opening[i]!));
 }
 const g=new Chess(p.fen);
 let nodes=0;
 const visited=new Map<string,number>();
 function search(depth:number,path:string[]):string[]|null{
  if(g.isCheckmate())return g.turn()===opposite(side)?path:null;
  if(depth===0||nodes>=budget||g.isStalemate())return null;
  const key=g.fen().split(' ').slice(0,4).join(' ');
  if((visited.get(key)??-1)>=depth)return null;visited.set(key,depth);
  // SAN already computed; prioritize immediate mate, checks, and promotions.
  const moves=g.moves({verbose:true}).sort((a,b)=>weight(b.san)-weight(a.san));
  for(const m of moves){if(++nodes>budget)return null;g.move(m.lan);const witness=search(depth-1,[...path,m.lan]);g.undo();if(witness)return witness}
  return null;
 }
 function weight(s:string){return s.includes('#')?100:s.includes('+')?10:s.includes('=Q')?5:0}
 const witness=search(3,[]);
 return witness&&verifyMateWitness(p.fen,side,witness,history)?{kind:'possible',witness}:{kind:'unknown'};
}
