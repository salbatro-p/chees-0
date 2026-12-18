import data from '../data/transfer.json' with {type:'json'};
import {checksum} from '../../chess-domain/src/record.ts';
import {canonicalFen,readPosition,applyLegalMove,parseUci,replayFen,replayLine} from '../../chess-domain/src/rules.ts';
import {fingerprint} from '../../chess-learn/src/fingerprint.ts';
import {ITEMS} from '../../chess-learn/src/content.ts';
import {exactProof,goalAnswers,stableConcern,REFINE_NODES,compare} from './review.ts';
import type {ReviewSource,ReviewPly,Analysis,Proof,Goal} from './review.ts';
import {ENGINE_ID} from '../../chess-ai/src/types.ts';
import type {PV} from '../../chess-ai/src/types.ts';
export const DAY=86400000,INTERVALS=[1,3,7,14,30] as const;
export type Transfer=Readonly<{id:string;fen:string;goal:Goal;answers:readonly string[];source:'original-composed';seed:number}>;
export const TRANSFERS=data.items as readonly Transfer[];
export function validateTransfers():void{
 const seen=new Set(ITEMS.map(i=>fingerprint(i.fen))),ids=new Set<string>();
 for(const t of TRANSFERS){const key=fingerprint(t.fen);if(seen.has(key)||ids.has(t.id)||canonicalFen(t.fen)!==t.fen||!['mate_one','avoid_mate_one'].includes(t.goal)||JSON.stringify(goalAnswers(t.fen,t.goal))!==JSON.stringify(t.answers))throw Error('invalid_transfer_bank');seen.add(key);ids.add(t.id)}
}
export const transfer=(id:string)=>{const t=TRANSFERS.find(v=>v.id===id);if(!t)throw Error('unknown_transfer');return t};
type Basis=Readonly<{kind:'exact';proof:Proof}|{kind:'engine';preview:Analysis;refined:Analysis}>;
export type Card=Readonly<{id:string;sourceId:string;sourceFingerprint:string;ply:ReviewPly;skill:'F07'|'C01'|'C02';basis:Basis;createdAt:number;transferId:string|null}>;
export type Attempt=Readonly<{id:string;at:number;kind:'recall'|'transfer';uci:string;correct:boolean}>;
export type Entry=Readonly<{card:Card;revision:number;dueAt:number;stage:number;attempts:readonly Attempt[];transferOpenedAt:number|null}>;
export type Book=Readonly<{version:1;revision:number;entries:readonly Entry[]}>;
export const emptyBook=():Book=>({version:1,revision:0,entries:[]});
const verifyPV=(fen:string,pv:PV|null)=>{if(pv&&(!pv.uci.length||replayLine(fen,pv.uci).join(' ')!==pv.san.join(' ')))throw Error('invalid_card_pv')};
export function verifyCard(c:Card):void{
 const p=c.ply,s=p.before;
 if(c.id!==c.sourceId+':'+c.sourceFingerprint+':'+p.ply||!c.sourceId||!Number.isSafeInteger(p.ply)||p.ply<0||p.ply!==s.history.length||s.gameId!==c.sourceId||s.revision!==p.ply||replayFen(s.initialFen,s.history)!==s.fen||!Number.isSafeInteger(c.createdAt)||c.createdAt<0)throw Error('invalid_card_source');
 const pos=readPosition(s.fen),r=applyLegalMove(s.fen,parseUci(p.played));
 if(!r.ok||r.position.fen!==p.afterFen||r.move.san!==p.san||p.side!==pos.turn||s.turn!==pos.turn||p.fullmove!==pos.fullmove||s.legal.join(' ')!==pos.legal.map(m=>m.uci).join(' '))throw Error('invalid_card_move');
 if(c.basis.kind==='exact'){
  const proof=exactProof(p);if(!proof||JSON.stringify(proof)!==JSON.stringify(c.basis.proof)||c.skill!==proof.skill)throw Error('invalid_card_proof');
 }else if(c.basis.kind==='engine'){
  const {preview,refined}=c.basis;if(c.skill!=='C02'||c.transferId!==null||!stableConcern(preview,refined))throw Error('invalid_engine_card');
  for(const a of [preview,refined]){
   if(a.engine!==ENGINE_ID||a.fen!==s.fen||a.ply!==p.ply||a.side!==p.side||!a.best||!a.played||a.played.uci[0]!==p.played)throw Error('invalid_card_analysis');
   for(const pv of [a.best,a.played,...a.lines])verifyPV(s.fen,pv);
   const cmp=compare(a.best.score,a.played.score);if(cmp.grade!==a.grade||cmp.gap!==a.gap)throw Error('invalid_card_grade');
  }
 }else throw Error('invalid_card_basis');
 if(c.transferId){const t=transfer(c.transferId);if(c.basis.kind!=='exact'||t.goal!==c.basis.proof.goal||fingerprint(t.fen)===fingerprint(s.fen))throw Error('invalid_transfer_assignment')}
}
export function makeCard(source:ReviewSource,p:ReviewPly,preview:Analysis|undefined,refined:Analysis|undefined,book:Book,at:number):Card{
 if(source.plies[p.ply]!==p)throw Error('invalid_source_ply');
 const proof=exactProof(p),basis:Basis=proof?{kind:'exact',proof}:preview&&refined&&stableConcern(preview,refined)?{kind:'engine',preview,refined}:(()=>{throw Error('insufficient_evidence')})();
 const occupied=new Set(book.entries.flatMap(e=>[fingerprint(e.card.ply.before.fen),...(e.card.transferId?[fingerprint(transfer(e.card.transferId).fen)]:[])]));
 for(const ply of source.plies)occupied.add(fingerprint(ply.before.fen));occupied.add(fingerprint(p.afterFen));
 const t=proof?TRANSFERS.find(v=>v.goal===proof.goal&&!occupied.has(fingerprint(v.fen))):undefined;
 const c:Card={id:source.id+':'+source.fingerprint+':'+p.ply,sourceId:source.id,sourceFingerprint:source.fingerprint,ply:p,skill:proof?.skill??'C02',basis,createdAt:at,transferId:t?.id??null};verifyCard(c);return c
}
export type Action={type:'add';card:Card}|{type:'open_transfer';cardId:string;at:number}|{type:'attempt';cardId:string;id:string;kind:'recall'|'transfer';uci:string;at:number};
export function change(b:Book,a:Action):Book{
 if(a.type==='add'){
  verifyCard(a.card);if(b.entries.some(e=>e.card.id===a.card.id))return b;
  if(b.entries.length>=300||a.card.transferId&&b.entries.some(e=>e.card.transferId===a.card.transferId))throw Error('notebook_limit_or_conflict');
  return {...b,revision:b.revision+1,entries:[...b.entries,{card:a.card,revision:0,dueAt:a.card.createdAt,stage:-1,attempts:[],transferOpenedAt:null}]};
 }
 const e=b.entries.find(e=>e.card.id===a.cardId);if(!e)throw Error('unknown_card');
 const last=Math.max(e.card.createdAt,e.attempts.at(-1)?.at??0,e.transferOpenedAt??0);
 if(!Number.isSafeInteger(a.at)||a.at<last)throw Error('invalid_notebook_time');
 let next:Entry;
 if(a.type==='open_transfer'){
  if(e.transferOpenedAt!==null)return b;
  if(!e.card.transferId||!e.attempts.some(v=>v.kind==='recall'&&v.correct))throw Error('transfer_locked');
  next={...e,revision:e.revision+1,transferOpenedAt:a.at};
 }else{
  if(e.attempts.some(v=>v.id===a.id))return b;
  if(!a.id||e.attempts.length>=100||e.card.basis.kind!=='exact')throw Error('invalid_attempt');
  if(a.kind==='recall'&&a.at<e.dueAt)throw Error('not_due');
  if(a.kind==='transfer'&&(!e.card.transferId||e.transferOpenedAt===null||e.attempts.some(v=>v.kind==='transfer')))throw Error('transfer_locked');
  const t=a.kind==='transfer'?transfer(e.card.transferId!):null,fen=t?.fen??e.card.ply.before.fen,answers=t?.answers??e.card.basis.proof.answers;
  if(!readPosition(fen).legal.some(m=>m.uci===a.uci))throw Error('illegal_attempt');
  const correct=answers.includes(a.uci),stage=a.kind==='recall'?(correct?Math.min(e.stage+1,4):0):e.stage;
  next={...e,revision:e.revision+1,stage,dueAt:a.kind==='recall'?a.at+INTERVALS[stage]! * DAY:e.dueAt,attempts:[...e.attempts,{id:a.id,at:a.at,kind:a.kind,uci:a.uci,correct}]};
 }
 return {...b,revision:b.revision+1,entries:b.entries.map(x=>x===e?next:x)};
}
export function encodeBook(b:Book){const payload=JSON.stringify(b);if(payload.length>12_000_000)throw Error('notebook_too_large');return {version:1,payload,checksum:checksum(payload)}}
export function decodeBook(raw:unknown):Book{
 const e=raw as ReturnType<typeof encodeBook>;
 if(!e||e.version!==1||typeof e.payload!=='string'||e.payload.length>12_000_000||checksum(e.payload)!==e.checksum)throw Error('notebook_corrupt');
 const b=JSON.parse(e.payload) as Book;if(b.version!==1||!Array.isArray(b.entries)||b.entries.length>300)throw Error('notebook_version');
 let generated=emptyBook();
 for(const entry of b.entries){
  generated=change(generated,{type:'add',card:entry.card});
  let opened=false;
  for(const attempt of entry.attempts){
   if(!opened&&entry.transferOpenedAt!==null&&entry.transferOpenedAt<=attempt.at&&attempt.kind==='transfer'){generated=change(generated,{type:'open_transfer',cardId:entry.card.id,at:entry.transferOpenedAt});opened=true}
   // Opening can occur between recall attempts too; preserve time ordering even if transfer never answered.
   if(!opened&&entry.transferOpenedAt!==null&&entry.transferOpenedAt<attempt.at){generated=change(generated,{type:'open_transfer',cardId:entry.card.id,at:entry.transferOpenedAt});opened=true}
   generated=change(generated,{type:'attempt',cardId:entry.card.id,id:attempt.id,kind:attempt.kind,uci:attempt.uci,at:attempt.at});
  }
  if(!opened&&entry.transferOpenedAt!==null)generated=change(generated,{type:'open_transfer',cardId:entry.card.id,at:entry.transferOpenedAt});
 }
 if(JSON.stringify(generated)!==JSON.stringify(b))throw Error('notebook_replay_mismatch');
 return generated
}
