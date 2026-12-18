import type {Game} from '../../chess-domain/src/game.ts';
import type {Color} from '../../chess-domain/src/rules.ts';
export const ENGINE_ID='stockfish@19.0.2/lite-single' as const;
export type Score=Readonly<{kind:'cp'|'mate';value:number;bound:'exact'|'lower'|'upper'}>;
export type PV=Readonly<{rank:number;depth:number;nodes:number|null;score:Score;uci:readonly string[];san:readonly string[]}>;
export type Snapshot=Readonly<{gameId:string;revision:number;fen:string;initialFen:string;history:readonly string[];legal:readonly string[];turn:Color}>;
export const snapshot=(g:Game):Snapshot=>({gameId:g.initial.id,revision:g.revision,fen:g.position.fen,initialFen:g.initial.fen,history:g.moves.map(m=>m.uci),legal:g.position.legal.map(m=>m.uci),turn:g.position.turn});
export const matches=(s:Snapshot,g:Game)=>s.gameId===g.initial.id&&s.revision===g.revision&&s.fen===g.position.fen;
export type SearchResult=Readonly<{engine:typeof ENGINE_ID;snapshot:Snapshot;bestmove:string|null;lines:readonly PV[];nodesBudget:number;elapsedMs:number}>;
export interface Transport{send(line:string):void;listen(line:(text:string)=>void,fail:(err:Error)=>void):()=>void;close():void}
export type TransportFactory=()=>Transport;
