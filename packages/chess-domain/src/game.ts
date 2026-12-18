import { applyLegalMove, canonicalFen, INITIAL_FEN, opposite, readPosition, intentUci } from './rules.ts';
import type { Color, Intent, Position } from './rules.ts';
import { validateOpponent } from './opponent.ts';
import type { Opponent } from './opponent.ts';
import { deadByMaterial, deadByForcedProof, mateCapability, verifyMateWitness } from './adjudication.ts';

export type Score='1-0'|'0-1'|'1/2-1/2';
export type Reason='checkmate'|'stalemate'|'dead_material'|'dead_proven'|'fivefold'|'seventy_five'|'threefold_claim'|'fifty_move_claim'|'agreement'|'resignation'|'flag'|'flag_impossible'|'resignation_impossible'|'imported_result'|'local_settlement';
export type Result=Readonly<{score:Score;reason:Reason;witness?:readonly string[]}>;
export type ClockConfig=Readonly<{initialMs:number|null;incrementMs:number}>;
export type Initial=Readonly<{id:string;fen:string;clock:ClockConfig;ruleset:'atelier-local-v1';opponent?:Opponent}>;
export type Command=(
 {type:'move';actor:Color;intent:Intent;source?:'human'|'engine'}|{type:'claim';actor:Color;source?:'human'|'engine';basis:'threefold'|'fifty';prospective?:Intent}|
 {type:'offer';actor:Color}|{type:'answer';actor:Color;accept:boolean}|{type:'resign';actor:Color}|
 {type:'pause'}|{type:'resume'}|{type:'tick'}|{type:'recover_pause'}|
 {type:'prove';witness:readonly string[]}|{type:'settle';score:Score}|{type:'import_result';score:Score}
)&{id:string;expectedRevision:number};
export type Event=Readonly<{command:Command;elapsedMs:number}>;
export type MoveRecord=Readonly<{uci:string;san:string;fen:string;key:string;color:Color;fullmove:number;whiteMs:number|null;blackMs:number|null}>;
export type Game=Readonly<{
 initial:Initial;revision:number;events:readonly Event[];position:Position;repetition:Readonly<Record<string,number>>;moves:readonly MoveRecord[];
 status:'paused'|'running'|'ended'|'adjudication';remaining:Readonly<{w:number|null;b:number|null}>;
 result:Result|null;offer:Color|null;pending:Readonly<{beneficiary:Color;cause:'flag'|'resignation'}>|null;
}>;
export type RejectReason='stale_revision'|'duplicate_request'|'invalid_command'|'terminal'|'paused'|'wrong_turn'|'illegal_move'|'promotion_required'|'invalid_claim'|'not_due'|'no_offer'|'wrong_actor'|'not_adjudication'|'invalid_witness'|'wrong_source';
export type Dispatch={ok:true;game:Game}|{ok:false;reason:RejectReason};
const win=(s:Color):Score=>s==='w'?'1-0':'0-1';
const draw=(reason:Reason):Result=>({score:'1/2-1/2',reason});
function autoOutcome(p:Position,count:number):Result|null{
 if(p.checkmate)return {score:win(opposite(p.turn)),reason:'checkmate'};
 if(p.stalemate)return draw('stalemate');
 if(deadByMaterial(p))return draw('dead_material');
 if(deadByForcedProof(p))return draw('dead_proven');
 if(count>=5)return draw('fivefold');
 if(p.halfmove>=150)return draw('seventy_five');
 return null;
}
export function createGame(id:string,fen=INITIAL_FEN,clock:ClockConfig={initialMs:null,incrementMs:0},opponent?:Opponent):Game{
 if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||!(clock.initialMs===null||(Number.isSafeInteger(clock.initialMs)&&clock.initialMs>=100&&clock.initialMs<=86_400_000))||
 !Number.isSafeInteger(clock.incrementMs)||clock.incrementMs<0||clock.incrementMs>600_000||(clock.initialMs===null&&clock.incrementMs!==0))throw new Error('invalid_game_config');
 const fixed=opponent===undefined?undefined:validateOpponent(opponent);
 const normalized=canonicalFen(fen),position=readPosition(normalized),result=autoOutcome(position,1);
 return {initial:{id,fen:normalized,clock:{...clock},ruleset:'atelier-local-v1',...(fixed?{opponent:fixed}:{})},events:[],revision:0,position,repetition:{[position.key]:1},moves:[],
 status:result?'ended':clock.initialMs===null?'running':'paused',remaining:{w:clock.initialMs,b:clock.initialMs},result,offer:null,pending:null};
}
export function availableClaims(game:Game){
 return {threefold:(game.repetition[game.position.key]??0)>=3,fifty:game.position.halfmove>=100};
}
export function projectedClock(game:Game,elapsedMs:number):{w:number|null;b:number|null}{
 const r={...game.remaining};const side=game.position.turn;
 if(game.status==='running'&&r[side]!==null)r[side]=Math.max(0,r[side]-Math.max(0,Math.floor(elapsedMs)));
 return r;
}
function finalize(g:Game,result:Result):Game{return {...g,result,status:'ended',pending:null,offer:null}}
function adjudicate(g:Game,beneficiary:Color,cause:'flag'|'resignation'):Game{
 const capability=mateCapability(g.position,beneficiary,240,g.repetition);
 if(capability.kind==='impossible')return finalize(g,draw(cause==='flag'?'flag_impossible':'resignation_impossible'));
 if(capability.kind==='possible')return finalize(g,{score:win(beneficiary),reason:cause,witness:capability.witness});
 return {...g,status:'adjudication',pending:{beneficiary,cause},offer:null};
}
const rejected=(reason:RejectReason):Dispatch=>({ok:false,reason});
const validColor=(v:unknown):v is Color=>v==='w'||v==='b';
const validScore=(v:unknown):v is Score=>v==='1-0'||v==='0-1'||v==='1/2-1/2';
function validIntent(v:unknown):v is Intent{
 if(!v||typeof v!=='object')return false;
 const m=v as Record<string,unknown>;
 return typeof m.from==='string'&&/^[a-h][1-8]$/.test(m.from)&&typeof m.to==='string'&&/^[a-h][1-8]$/.test(m.to)&&(m.promotion===undefined||['q','r','b','n'].includes(String(m.promotion)));
}
function validCommand(value:unknown):value is Command{
 if(!value||typeof value!=='object')return false;
 const c=value as Record<string,unknown>;
 if(typeof c.id!=='string'||!Number.isSafeInteger(c.expectedRevision)||Number(c.expectedRevision)<0)return false;
 switch(c.type){
 case 'move':return validColor(c.actor)&&validIntent(c.intent)&&(c.source===undefined||c.source==='human'||c.source==='engine');
 case 'claim':return (c.source===undefined||c.source==='human'||c.source==='engine')&&validColor(c.actor)&&(c.basis==='threefold'||c.basis==='fifty')&&(c.prospective===undefined||validIntent(c.prospective));
 case 'offer':case 'resign':return validColor(c.actor);
 case 'answer':return validColor(c.actor)&&typeof c.accept==='boolean';
 case 'prove':return Array.isArray(c.witness)&&c.witness.length<=100&&c.witness.every(x=>typeof x==='string'&&/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(x));
 case 'settle':case 'import_result':return validScore(c.score);
 case 'pause':case 'resume':case 'tick':case 'recover_pause':return true;
 default:return false;
 }
}
export function dispatch(game:Game,command:Command,elapsedMs:number):Dispatch{
 if(!validCommand(command)||!/^[A-Za-z0-9_-]{1,100}$/.test(command.id)||!Number.isSafeInteger(elapsedMs)||elapsedMs<0||elapsedMs>Number.MAX_SAFE_INTEGER/4)return rejected('invalid_command');
 if(game.events.some(e=>e.command.id===command.id))return rejected('duplicate_request');
 if(command.expectedRevision!==game.revision)return rejected('stale_revision');
 if(game.status==='ended')return rejected('terminal');
 const opp=game.initial.opponent;
 if(command.type==='move'||command.type==='claim'){
  const source=command.source??'human';
  if(source!==(opp&&command.actor!==opp.human?'engine':'human'))return rejected('wrong_source');
 }
 if(opp&&(command.type==='offer'||command.type==='answer'||(command.type==='resign'&&command.actor!==opp.human)||command.type==='import_result'))return rejected('wrong_source');
 if(game.events.length>=20_000)return rejected('invalid_command');
 if(command.type==='recover_pause'&&elapsedMs!==0)return rejected('invalid_command');
 const turn=game.position.turn,remaining=projectedClock(game,elapsedMs);
 const commit=(g:Game):Dispatch=>({ok:true,game:{...g,revision:game.revision+1,events:[...game.events,{command:structuredClone(command),elapsedMs}]}});
 let next:Game={...game,remaining};
 // Clock deadline precedes move validation. A rejected non-expired move never consumes/persists time.
 // Recovery after a process restart intentionally freezes at the last durable checkpoint.
 if(game.status==='running'&&command.type!=='recover_pause'&&remaining[turn]===0){
  return commit(adjudicate(next,opposite(turn),'flag'));
 }
 if(game.status==='adjudication'){
  if(command.type==='prove'&&game.pending){
   if(!verifyMateWitness(game.position.fen,game.pending.beneficiary,command.witness,game.repetition))return rejected('invalid_witness');
   return commit(finalize(next,{score:win(game.pending.beneficiary),reason:game.pending.cause,witness:[...command.witness]}));
  }
  if(command.type==='settle')return commit(finalize(next,{score:command.score,reason:'local_settlement'}));
  return rejected('not_adjudication');
 }
 if(command.type==='recover_pause'||command.type==='pause'){
  if(game.status!=='running'||game.initial.clock.initialMs===null)return rejected('invalid_command');
  return commit({...next,status:'paused'});
 }
 if(command.type==='resume'){
  if(game.status!=='paused')return rejected('invalid_command');
  return commit({...next,status:'running'});
 }
 if(command.type==='import_result'){
  // Only the PGN loader uses this path, for a historical result not implied by the board.
  if(game.initial.clock.initialMs!==null)return rejected('invalid_command');
  return commit(finalize(next,{score:command.score,reason:'imported_result'}));
 }
 if(game.status!=='running')return rejected('paused');
 if(command.type==='tick')return rejected('not_due');
 if(command.type==='prove'||command.type==='settle')return rejected('not_adjudication');
 if(command.type==='resign')return commit(adjudicate(next,opposite(command.actor),'resignation'));
 if(command.type==='answer'){
  if(game.offer===null)return rejected('no_offer');
  if(command.actor!==opposite(game.offer))return rejected('wrong_actor');
  return commit(command.accept?finalize(next,draw('agreement')):{...next,offer:null});
 }
 if(command.actor!==turn)return rejected('wrong_turn');
 if(command.type==='offer'){
  if(game.offer!==null)return rejected('invalid_command');
  return commit({...next,offer:command.actor});
 }
 if(command.type==='claim'){
  let p=game.position,count=game.repetition[p.key]??0;
  if(command.prospective){
   const attempted=applyLegalMove(p.fen,command.prospective);
   if(!attempted.ok)return rejected('invalid_claim');
   p=attempted.position;count=(game.repetition[p.key]??0)+1;
  }
  const valid=command.basis==='threefold'?count>=3:p.halfmove>=100;
  if(!valid)return rejected('invalid_claim');
  return commit(finalize(next,draw(command.basis==='threefold'?'threefold_claim':'fifty_move_claim')));
 }
 const attempted=applyLegalMove(game.position.fen,command.intent);
 if(!attempted.ok)return rejected(attempted.reason);
 if(remaining[turn]!==null)remaining[turn]=Math.min(Number.MAX_SAFE_INTEGER/4,remaining[turn]+game.initial.clock.incrementMs);
 const p=attempted.position,count=(game.repetition[p.key]??0)+1;
 const move:MoveRecord={uci:intentUci(command.intent),san:attempted.move.san,fen:p.fen,key:p.key,color:turn,fullmove:game.position.fullmove,whiteMs:remaining.w,blackMs:remaining.b};
 next={...next,remaining,position:p,moves:[...game.moves,move],repetition:{...game.repetition,[p.key]:count},offer:null};
 const outcome=autoOutcome(p,count);
 return commit(outcome?finalize(next,outcome):next);
}
export function restore(initial:Initial,events:readonly Event[]):Game{
 if(initial.ruleset!=='atelier-local-v1'||events.length>20_000)throw new Error('unsupported_record');
 let game=createGame(initial.id,initial.fen,initial.clock,initial.opponent);
 for(const event of events){
  const outcome=dispatch(game,event.command,event.elapsedMs);
  if(!outcome.ok)throw new Error('invalid_replay:'+outcome.reason);
  game=outcome.game;
 }
 return game;
}
