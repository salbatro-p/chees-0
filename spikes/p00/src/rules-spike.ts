/**
 * P00 technical spike: validate library suitability and UI boundary.
 * Not the final FIDE adjudicator, persistence layer, clock or rated GameSession.
 */
import { Chess, validateFen } from 'chess.js';
import type { Color, PieceSymbol, Square } from 'chess.js';

export type Promotion = 'q' | 'r' | 'b' | 'n';
export type MoveIntent = Readonly<{ from: Square; to: Square; promotion?: Promotion; revision: number }>;
export type Rejection = 'stale_revision' | 'terminal' | 'illegal_move' | 'promotion_required';
export type MoveResult = { ok: false; reason: Rejection } | { ok: true; san: string; uci: string; revision: number };
export type BoardPiece = Readonly<{ square: Square; color: Color; type: PieceSymbol }>;
export type Snapshot = Readonly<{
  revision: number; fen: string; turn: Color; check: boolean;
  terminal: 'checkmate' | 'stalemate' | null;
  pieces: ReadonlyArray<BoardPiece>; legalUci: ReadonlyArray<string>;
  history: ReadonlyArray<string>;
}>;
export const START_FEN = new Chess().fen();
export const FILES = 'abcdefgh';
export function squareAt(row: number, col: number, flipped: boolean): Square {
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row > 7 || col < 0 || col > 7) throw new RangeError('square');
  const file = FILES[flipped ? 7 - col : col];
  return (file + String(flipped ? row + 1 : 8 - row)) as Square;
}
export class RulesSpike {
  #game: Chess;
  #revision = 0;
  constructor(fen = START_FEN) {
    if (!validateFen(fen).ok) throw new Error('invalid_fen');
    this.#game = new Chess(fen);
  }
  snapshot(): Snapshot {
    const g = this.#game;
    const terminal = g.isCheckmate() ? 'checkmate' : g.isStalemate() ? 'stalemate' : null;
    const pieces = g.board().flat().flatMap(p => p ? [{square:p.square,color:p.color,type:p.type}] : []);
    const legalUci = terminal ? [] : g.moves({verbose:true}).map(m=>m.from+m.to+(m.promotion??''));
    return {revision:this.#revision, fen:g.fen(), turn:g.turn(),check:g.isCheck(),terminal,pieces,legalUci,history:g.history()};
  }
  submit(intent: MoveIntent): MoveResult {
    const before = this.snapshot();
    if(intent.revision !== before.revision) return {ok:false,reason:'stale_revision'};
    if(before.terminal) return {ok:false,reason:'terminal'};
    const prefix=intent.from+intent.to;
    const uci=prefix+(intent.promotion??'');
    if(!intent.promotion && before.legalUci.some(m=>m.startsWith(prefix) && m.length===5)) return {ok:false,reason:'promotion_required'};
    if(!before.legalUci.includes(uci)) return {ok:false,reason:'illegal_move'};
    const move = this.#game.move({from:intent.from,to:intent.to,...(intent.promotion ? {promotion:intent.promotion} : {})});
    this.#revision++;
    return {ok:true,san:move.san,uci,revision:this.#revision};
  }
  reset(fen = START_FEN): void {
    if(!validateFen(fen).ok) throw new Error('invalid_fen');
    this.#game = new Chess(fen);
    this.#revision++;
  }
}
// Used for independent library feasibility, not a production performance assertion.
export function perft(fen: string, depth: number): number {
  if(!Number.isSafeInteger(depth)||depth<0||depth>4)throw new RangeError('depth must be 0..4');
  const game=new Chess(fen);
  return depth===0 ? 1 : game.perft(depth);
}
