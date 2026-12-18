/** Standard chess rules adapter. No UI, IO, clocks, or mutable Chess crosses this boundary. */
import { Chess, validateFen } from 'chess.js';
import type { Color, PieceSymbol, Square } from 'chess.js';
export type { Color, PieceSymbol, Square };
export type Promotion='q'|'r'|'b'|'n';
export type Intent=Readonly<{from:Square;to:Square;promotion?:Promotion}>;
export type BoardPiece=Readonly<{square:Square;color:Color;type:PieceSymbol}>;
export type LegalMove=Readonly<{uci:string;san:string;from:Square;to:Square;promotion?:Promotion}>;
export type Position=Readonly<{fen:string;key:string;turn:Color;halfmove:number;fullmove:number;check:boolean;checkmate:boolean;stalemate:boolean;pieces:readonly BoardPiece[];legal:readonly LegalMove[]}>;
export const INITIAL_FEN=new Chess().fen();
export const opposite=(color:Color):Color=>color==='w'?'b':'w';
const square=(s:string):s is Square=>/^[a-h][1-8]$/.test(s);
export function parseUci(uci:string):Intent{
 if(!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))throw new Error('invalid_uci');
 return {from:uci.slice(0,2) as Square,to:uci.slice(2,4) as Square,...(uci.length===5?{promotion:uci[4] as Promotion}:{})};
}
export function intentUci(intent:Intent){return intent.from+intent.to+(intent.promotion??'')}
export function canonicalFen(fen:string):string{
 if(typeof fen!=='string'||fen.length>160||fen.trim()!==fen||fen.split(' ').length!==6||!validateFen(fen).ok)throw new Error('invalid_fen');
 const [,,rights,ep,half,full]=fen.split(' ');
 if(!/^(0|[1-9]\d*)$/.test(half!)||!/^([1-9]\d*)$/.test(full!)||Number(half)>100_000||Number(full)>100_000)throw new Error('invalid_fen_counters');
 const g=new Chess(fen),board=g.board().flat().filter(p=>p!==null);
 for(const side of ['w','b'] as const){
  const own=board.filter(p=>p.color===side);
  if(own.length>16||own.filter(p=>p.type==='p').length>8)throw new Error('invalid_fen_material');
 }
 const inactive=opposite(g.turn()),king=board.find(p=>p.color===inactive&&p.type==='k');
 if(!king||g.isAttacked(king.square,g.turn()))throw new Error('invalid_fen_inactive_king');
 for(const [r,color,ks,rs] of [['K','w','e1','h1'],['Q','w','e1','a1'],['k','b','e8','h8'],['q','b','e8','a8']] as const){
  if(rights?.includes(r)&&(g.get(ks)?.type!=='k'||g.get(ks)?.color!==color||g.get(rs)?.type!=='r'||g.get(rs)?.color!==color))throw new Error('invalid_fen_castling');
 }
 if(ep!=='-'){
  if(!ep||!square(ep)||ep[1]!== (g.turn()==='w'?'6':'3')||Number(half)!==0)throw new Error('invalid_fen_ep');
  const file=ep[0],pawn=(file+(g.turn()==='w'?'5':'4')) as Square,origin=(file+(g.turn()==='w'?'7':'2')) as Square;
  if(g.get(ep)||g.get(origin)||g.get(pawn)?.type!=='p'||g.get(pawn)?.color!==inactive)throw new Error('invalid_fen_ep');
 }
 // Default chess.js FEN includes en-passant only if a legal capture exists.
 return g.fen();
}
function position(g:Chess):Position{
 const fen=g.fen(),parts=fen.split(' ');
 const pieces=g.board().flat().flatMap(p=>p?[{square:p.square,color:p.color,type:p.type}]:[]);
 const moves=g.moves({verbose:true});
 const legal=moves.map(m=>({uci:m.lan,san:m.san,from:m.from,to:m.to,...(m.promotion?{promotion:m.promotion as Promotion}:{})}));
 // Explicit legal en-passant check for position equivalence, independent of FEN formatting.
 const ep=moves.some(m=>m.isEnPassant())?parts[3]:'-';
 return {fen,key:[parts[0],parts[1],parts[2],ep].join(' '),turn:g.turn(),halfmove:Number(parts[4]),fullmove:Number(parts[5]),check:g.isCheck(),checkmate:g.isCheckmate(),stalemate:g.isStalemate(),pieces,legal};
}
export function readPosition(fen:string):Position{return position(new Chess(fen))}
export type MoveAttempt={ok:false;reason:'illegal_move'|'promotion_required'}|{ok:true;position:Position;move:LegalMove};
export function applyLegalMove(fen:string,intent:Intent):MoveAttempt{
 const g=new Chess(fen),before=position(g),uci=intentUci(intent);
 if(!intent.promotion&&before.legal.some(m=>m.uci.slice(0,4)===uci&&m.promotion))return {ok:false,reason:'promotion_required'};
 const selected=before.legal.find(m=>m.uci===uci);
 if(!selected)return {ok:false,reason:'illegal_move'};
 g.move({from:intent.from,to:intent.to,...(intent.promotion?{promotion:intent.promotion}:{})});
 return {ok:true,position:position(g),move:selected};
}
export function perft(fen:string,depth:number):number{
 if(!Number.isInteger(depth)||depth<0||depth>5)throw new Error('perft_depth');
 const g=new Chess(canonicalFen(fen));return depth===0?1:g.perft(depth);
}
// Uses the library's make/unmake, not FEN reconstruction alone. Audit every intermediate undo.
export function auditUndo(startFen:string,ucis:readonly string[]):boolean{
 const g=new Chess(canonicalFen(startFen)),states=[g.fen()];
 for(const uci of ucis){g.move(parseUci(uci));states.push(g.fen())}
 for(let i=ucis.length-1;i>=0;i--){if(!g.undo()||g.fen()!==states[i])return false}
 return g.history().length===0;
}
export function squareAt(row:number,col:number,flipped:boolean):Square{
 if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||row>7||col<0||col>7)throw new RangeError('square');
 return ('abcdefgh'[flipped?7-col:col]+String(flipped?row+1:8-row)) as Square;
}
// Validates every engine PV / replay path against the same authoritative rules.
// Unlike the mutable library object, only immutable notation is returned.
export function replayLine(fen:string,ucis:readonly string[]):readonly string[]{
 if(ucis.length>2000)throw Error('line_too_long');
 const g=new Chess(canonicalFen(fen)),san:string[]=[];
 for(const uci of ucis)san.push(g.move(parseUci(uci)).san);
 return san;
}
export function replayFen(fen:string,ucis:readonly string[]):string{
 if(ucis.length>2000)throw Error('line_too_long');
 const g=new Chess(canonicalFen(fen));
 for(const u of ucis)g.move(parseUci(u));
 return g.fen();
}
/** Observable reasons for a castling question, using the same legal authority. */
export function castleAudit(fen:string,wing:'short'|'long'):readonly ('missing_right'|'blocked'|'check'|'cross_attacked'|'destination_attacked'|'other_illegal')[]{
 const g=new Chess(canonicalFen(fen)),side=g.turn(),rank=side==='w'?'1':'8',ks=wing==='short',code=side==='w'?(ks?'K':'Q'):(ks?'k':'q'),rights=g.fen().split(' ')[2]!;
 const king=('e'+rank) as Square,across=((ks?'f':'d')+rank) as Square,dest=((ks?'g':'c')+rank) as Square,rook=((ks?'h':'a')+rank) as Square;
 const result:Array<'missing_right'|'blocked'|'check'|'cross_attacked'|'destination_attacked'|'other_illegal'>=[];
 if(!rights.includes(code)||g.get(king)?.type!=='k'||g.get(rook)?.type!=='r')result.push('missing_right');
 if((ks?['f','g']:['d','c','b']).some(f=>g.get((f+rank) as Square)))result.push('blocked');
 if(g.isCheck())result.push('check');
 if(g.isAttacked(across,opposite(side)))result.push('cross_attacked');
 if(g.isAttacked(dest,opposite(side)))result.push('destination_attacked');
 if(!g.moves({verbose:true}).some(m=>m.from===king&&m.to===dest)&&!result.length)result.push('other_illegal');
 return result;
}
