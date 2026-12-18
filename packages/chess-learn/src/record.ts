import {checksum} from '../../chess-domain/src/record.ts';
import {restoreLearning} from './state.ts';
import type {Initial,Event,LearningState} from './state.ts';
export type LearningEnvelope=Readonly<{schema:1;payload:string;checksum:string}>;
export type LearningRef=Readonly<{id:string;revision:number}>;
export const learningRef=(s:LearningState):LearningRef=>({id:s.initial.id,revision:s.revision});
export function encodeLearning(s:LearningState):LearningEnvelope{
 const payload=JSON.stringify({initial:s.initial,events:s.events});if(payload.length>5_000_000)throw Error('learning_record_too_large');
 return {schema:1,payload,checksum:checksum(payload)};
}
function payloadOf(raw:unknown):{initial:Initial;events:Event[]}{
 if(!raw||typeof raw!=='object')throw Error('invalid_learning_envelope');
 const e=raw as Partial<LearningEnvelope>;
 if(e.schema!==1||typeof e.payload!=='string'||e.payload.length>5_000_000||e.checksum!==checksum(e.payload))throw Error('corrupt_learning_record');
 const d=JSON.parse(e.payload);if(!d.initial||!Array.isArray(d.events)||d.events.length>20000)throw Error('invalid_learning_payload');return d;
}
export function decodeLearning(raw:unknown):LearningState{const d=payloadOf(raw);return restoreLearning(d.initial,d.events)}
export function storedLearningRef(raw:unknown):LearningRef{const d=payloadOf(raw);return {id:d.initial.id,revision:d.events.length}}
