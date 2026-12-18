import { restore } from './game.ts';
import type { Game, Initial, Event } from './game.ts';
export type Envelope=Readonly<{version:1;payload:string;checksum:string}>;
export type Ref=Readonly<{id:string;revision:number}>;
export const ref=(g:Game):Ref=>({id:g.initial.id,revision:g.revision});
// Non-cryptographic corruption detector. Never authentication or trust boundary.
export function checksum(value:string):string{
 let h=0x811c9dc5;
 for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,0x01000193)}
 return (h>>>0).toString(16).padStart(8,'0');
}
export function encode(g:Game):Envelope{
 const payload=JSON.stringify({initial:g.initial,events:g.events});
 if(payload.length>2_000_000)throw new Error('record_too_large');
 return {version:1,payload,checksum:checksum(payload)};
}
function payloadOf(raw:unknown):{initial:Initial;events:Event[]}{
 if(!raw||typeof raw!=='object')throw new Error('invalid_envelope');
 const e=raw as Partial<Envelope>;
 if(e.version!==1||typeof e.payload!=='string'||e.payload.length>2_000_000||checksum(e.payload)!==e.checksum)throw new Error('corrupt_or_unsupported_record');
 const p=JSON.parse(e.payload) as {initial?:Initial;events?:Event[]};
 if(!p.initial||!Array.isArray(p.events))throw new Error('invalid_record');
 return {initial:p.initial,events:p.events};
}
export function decode(raw:unknown):Game{const p=payloadOf(raw);return restore(p.initial,p.events)}
// CAS does not replay an entire match on every write; full replay is required on load.
export function storedRef(raw:unknown):Ref{const p=payloadOf(raw);if(typeof p.initial.id!=='string'||p.events.length>20_000)throw new Error('invalid_record_ref');return {id:p.initial.id,revision:p.events.length}}
export interface GameStore{
 load():Promise<Game|null>;
 commit(expected:Ref|null,game:Game):Promise<void>;
}
