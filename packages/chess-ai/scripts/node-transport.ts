import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import type {Transport} from '../src/types.ts';
export function nodeTransport(executable:string):Transport{
 const child=spawn(process.execPath,[executable],{stdio:['pipe','pipe','pipe']});const rl=createInterface({input:child.stdout});
 let failure:Error|null=null;const listeners=new Set<(err:Error)=>void>();
 const fail=(err:Error)=>{failure=err;for(const fn of listeners)fn(err)};
 child.on('error',fail);child.on('exit',code=>fail(Error('engine_exit:'+code)));child.stdin.on('error',fail);child.stderr.on('data',()=>{});
 return {send(cmd){if(failure)throw failure;child.stdin.write(cmd+'\n')},listen(line,err){rl.on('line',line);listeners.add(err);if(failure)queueMicrotask(()=>err(failure!));return ()=>{rl.off('line',line);listeners.delete(err)}},close(){child.kill();rl.close()}};
}
