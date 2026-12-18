import {readPosition} from '../../chess-domain/src/rules.ts';
// Board-only symmetry fingerprint: conservative, deliberately ignores rights, EP & counters.
// This detects exact reflected/color-inverted equivalents, not all semantic near duplicates.
export function fingerprint(fen:string):string{
 const p=readPosition(fen),variants:string[]=[];
 for(const horizontal of [false,true])for(const invert of [false,true]){
  const pieces=p.pieces.map(x=>{
   const file=x.square.charCodeAt(0)-97,rank=Number(x.square[1])-1;
   return (invert?(x.color==='w'?'b':'w'):x.color)+x.type+String(horizontal?7-file:file)+String(invert?7-rank:rank)
  }).sort().join(',');
  variants.push((invert?(p.turn==='w'?'b':'w'):p.turn)+':'+pieces)
 }
 return variants.sort()[0]!;
}
