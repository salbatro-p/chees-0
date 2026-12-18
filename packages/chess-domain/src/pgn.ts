import { Chess } from 'chess.js';
import { createGame, dispatch } from './game.ts';
import type { Game, Score, Command } from './game.ts';
import { INITIAL_FEN, canonicalFen, parseUci } from './rules.ts';
const SCORE=/^(1-0|0-1|1\/2-1\/2|\*)$/;
export function exportPgn(game:Game):string{
 const chess=new Chess(game.initial.fen);
 chess.setHeader('Event','Checkmate Atelier local game');
 chess.setHeader('Site','Local');
 chess.setHeader('White','White');
 chess.setHeader('Black','Black');
 if(game.initial.fen!==INITIAL_FEN){chess.setHeader('SetUp','1');chess.setHeader('FEN',game.initial.fen)}
 for(const m of game.moves)chess.move(parseUci(m.uci));
 chess.setHeader('Result',game.result?.score??'*');
 if(game.result)chess.setHeader('Termination',game.result.reason);
 return chess.pgn({maxWidth:80,newline:'\n'});
}
// Mainline only. Reject rather than silently drop variations or merge multiple games.
export function inspectPgn(text:string):{movetext:string;result:string}{
 if(typeof text!=='string'||text.length===0||text.length>100_000||/\x00/.test(text))throw new Error('pgn_size_or_encoding');
 const resultTags=[...text.matchAll(/^\s*\[Result\s+"([^"]+)"\]\s*$/gm)].map(m=>m[1]);
 if(resultTags.length>1)throw new Error('pgn_duplicate_result');
 const withoutTags=text.replace(/^\s*\[[A-Za-z0-9_]+\s+"(?:[^"\\]|\\.)*"\]\s*$/gm,' ');
 // Comments are treated as text only; truncated/unbalanced comments rejected.
 const withoutComments=withoutTags.replace(/\{[^{}]*\}/g,' ').replace(/;[^\r\n]*/g,' ');
 if(/[{}\[\]()]/.test(withoutComments))throw new Error('pgn_variations_or_unbalanced_syntax');
 const tokens=withoutComments.trim().split(/\s+/);
 const result=tokens.at(-1)??'';
 if(resultTags.length===1&&resultTags[0]!==result)throw new Error('pgn_result_mismatch');
 if(!SCORE.test(result)||tokens.slice(0,-1).some(t=>SCORE.test(t)))throw new Error('pgn_missing_or_multiple_results');
 return {movetext:withoutComments,result};
}
export function importPgn(id:string,text:string):Game{
 const inspected=inspectPgn(text);
 const chess=new Chess();
 chess.loadPgn(text,{strict:true});
 const headers=chess.getHeaders(),moves=chess.history({verbose:true});
 if(moves.length>2000)throw new Error('pgn_too_many_moves');
 if(headers.Result&&headers.Result!==inspected.result)throw new Error('pgn_result_mismatch');
 if(headers.SetUp==='1'&&!headers.FEN)throw new Error('pgn_missing_fen');
 if(headers.FEN&&headers.SetUp!=='1')throw new Error('pgn_setup_required');
 const fen=headers.FEN?canonicalFen(headers.FEN):INITIAL_FEN;
 let game=createGame(id,fen);
 for(const move of moves){
  const command:Command={id:'pgn_'+game.revision,expectedRevision:game.revision,type:'move',actor:move.color,intent:parseUci(move.lan)};
  const step=dispatch(game,command,0);
  if(!step.ok)throw new Error('pgn_replay:'+step.reason);
  game=step.game;
 }
 if(game.result&&game.result.score!==inspected.result)throw new Error('pgn_conflicting_result');
 if(!game.result&&inspected.result!=='*'){
  const step=dispatch(game,{type:'import_result',score:inspected.result as Score,id:'pgn_result',expectedRevision:game.revision},0);
  if(!step.ok)throw new Error('pgn_result_replay');
  game=step.game;
 }
 return game;
}
