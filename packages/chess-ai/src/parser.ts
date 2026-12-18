import { replayLine } from '../../chess-domain/src/rules.ts';
import type {PV,Score} from './types.ts';
const uci=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
const integer=(s:string|undefined,min:number,max:number)=>s&&/^-?\d+$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)>=min&&Number(s)<=max?Number(s):null;
export function bestMove(line:string):string|null|undefined{
 const parts=line.trim().split(/\s+/);if(parts[0]!=='bestmove')return undefined;
 const m=parts[1];if(m==='0000'||m==='(none)')return null;
 if(!m||!uci.test(m))throw Error('malformed_bestmove');
 return m;
}
export type RawPV=Omit<PV,'san'>;
export function readInfo(line:string):RawPV|null{
 if(line.length>24000||!line.startsWith('info ')||line.startsWith('info string '))return null;
 const t=line.trim().split(/\s+/),at=(k:string)=>t.indexOf(k),get=(k:string)=>at(k)<0?undefined:t[at(k)+1];
 const rank=integer(get('multipv')??'1',1,8),depth=integer(get('depth'),1,128),i=at('score'),p=at('pv');
 if(rank===null||depth===null||i<0||p<0||p<=i+2)return null;
 const kind=t[i+1],value=integer(t[i+2],-100000,100000);
 if((kind!=='cp'&&kind!=='mate')||value===null||(kind==='mate'&&value===0))return null;
 const flag=t[i+3],bound:Score['bound']=flag==='lowerbound'?'lower':flag==='upperbound'?'upper':'exact';
 const moves=t.slice(p+1);
 if(!moves.length||moves.length>128||!moves.every(x=>uci.test(x)))return null;
 return {rank,depth,nodes:integer(get('nodes'),0,Number.MAX_SAFE_INTEGER),score:{kind,value,bound},uci:moves};
}
export function validatePV(raw:RawPV,fen:string):PV|null{try{return {...raw,san:replayLine(fen,raw.uci)}}catch{return null}}
export function parseInfo(line:string,fen:string):PV|null{const raw=readInfo(line);return raw?validatePV(raw,fen):null
}
export function whiteScore(score:Score,turn:'w'|'b'):Score{
 if(turn==='w')return {...score};
 return {kind:score.kind,value:-score.value,bound:score.bound==='lower'?'upper':score.bound==='upper'?'lower':'exact'};
}
