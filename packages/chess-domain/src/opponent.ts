// Versioned immutable opponent contract. No rating or human-likeness claims.
import type {Color} from './rules.ts';
export const PROFILE_IDS=['explore','balanced','challenge'] as const;
export type ProfileId=typeof PROFILE_IDS[number];
export type Opponent=Readonly<{kind:'stockfish-local-v1';human:Color;profile:ProfileId;style:'balanced'|'initiative';seed:number}>;
export function validateOpponent(value:unknown):Opponent{
 if(!value||typeof value!=='object')throw Error('invalid_opponent');
 const p=value as Partial<Opponent>;
 if(p.kind!=='stockfish-local-v1'||(p.human!=='w'&&p.human!=='b')||!PROFILE_IDS.includes(p.profile as ProfileId)||(p.style!=='balanced'&&p.style!=='initiative')||!Number.isInteger(p.seed)||p.seed!<0||p.seed!>0xffffffff)throw Error('invalid_opponent');
 return Object.freeze({kind:p.kind,human:p.human,profile:p.profile!,style:p.style,seed:p.seed!});
}
