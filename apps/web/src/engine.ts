import {UciSession} from '../../../packages/chess-ai/src/session.ts';
import type {Transport} from '../../../packages/chess-ai/src/types.ts';
export const enginePath='/engine/stockfish-19-lite-single.js';
export function browserTransport():Transport{
 // Same-origin, explicitly provisioned local files; no CDN or silent network model.
 const worker=new Worker(enginePath);let closed=false;
 return {
  send(line){if(closed)throw Error('worker_closed');worker.postMessage(line)},
  listen(line,fail){
   const message=(e:MessageEvent)=>{if(typeof e.data==='string')line(e.data);else fail(Error('invalid_worker_message'))};
   const error=(e:ErrorEvent)=>{e.preventDefault();fail(Error('engine_worker_error: '+(e.message||'verify_local_engine_files')))};
   const bad=()=>fail(Error('engine_message_error'));
   worker.addEventListener('message',message);worker.addEventListener('error',error);worker.addEventListener('messageerror',bad);
   return ()=>{worker.removeEventListener('message',message);worker.removeEventListener('error',error);worker.removeEventListener('messageerror',bad)};
  },close(){closed=true;worker.terminate()}
 };
}
export const makeSession=()=>new UciSession(browserTransport);
