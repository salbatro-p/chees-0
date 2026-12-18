/**
 * Opt-in local probe. Requires the user to install a pinned Stockfish.js package
 * separately and set STOCKFISH_JS to its lite-single entrypoint. No binary vendored.
 * One process per test; validates engine bestmove through independent rules library.
 */
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { performance } from 'node:perf_hooks';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { RulesSpike, START_FEN } from '../src/rules-spike.ts';
const entry=process.env.STOCKFISH_JS;
if(!entry)throw new Error('Set STOCKFISH_JS to stockfish-19-lite-single.js from stockfish@19.0.2.');
const executable=resolve(entry);
const source=readFileSync(executable);
const wasm=readFileSync(resolve(dirname(executable),'stockfish-19-lite-single.wasm'));
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');
const positions=[
 {name:'initial',fen:START_FEN},
 {name:'kiwipete',fen:'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'},
 {name:'mate_in_one',fen:'7k/8/5KQ1/8/8/8/8/8 w - - 0 1'},
 {name:'checkmate',fen:'7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'}
];
async function probe(p:{name:string;fen:string}){
 const t=performance.now(),child=spawn(process.execPath,[executable],{stdio:['pipe','pipe','pipe']});
 const rl=createInterface({input:child.stdout});
 let lines:string[]=[];let errors='';child.stderr.on('data',d=>{errors+=String(d)});
 child.stdin.on('error',()=>{});const ended=new Promise<void>(resolve=>child.once('close',()=>resolve()));
 rl.on('line',line=>lines.push(line));
 function command(cmd:string,match:(line:string)=>boolean,timeout=15000):Promise<string>{
  return new Promise((resolve,reject)=>{
   let timer:NodeJS.Timeout;
   const bad=(reason:string)=>{cleanup();reject(new Error(reason))}
   const onLine=(s:string)=>{if(match(s)){cleanup();resolve(s)}};
   const onExit=()=>bad('engine exited before expected response');
   const onErr=(err:Error)=>bad(err.message);
   function cleanup(){clearTimeout(timer);rl.off('line',onLine);child.off('exit',onExit);child.off('error',onErr)}
   timer=setTimeout(()=>bad('timeout: '+cmd),timeout);
   rl.on('line',onLine);child.once('exit',onExit);child.once('error',onErr);
   child.stdin.write(cmd+'\n');
  });
 }
 try{
  await command('uci',s=>s==='uciok');
  child.stdin.write('setoption name Hash value 8\n');
  await command('isready',s=>s==='readyok');
  const ready_ms=performance.now()-t;
  child.stdin.write('position fen '+p.fen+'\n');
  const start=performance.now();
  const line=await command('go nodes 2000',s=>s.startsWith('bestmove '));
  const search_ms=performance.now()-start;
  const move=line.split(/\s+/)[1];
  const legal=new RulesSpike(p.fen).snapshot().legalUci;
  if(!move || (legal.length? !legal.includes(move): move!=='(none)'&&move!=='0000')){
   throw new Error('engine returned invalid move: '+line);
  }
  const response={position:p.name,ready_ms:Number(ready_ms.toFixed(3)),search_ms:Number(search_ms.toFixed(3)),bestmove:move,legal_count:legal.length,legal:true,transcript:lines.slice(),stderr:errors};
  child.stdin.write('quit\n');
  await Promise.race([ended,new Promise<void>(r=>setTimeout(r,1500))]);
  return response;
 }finally{if(child.exitCode===null)child.kill();rl.close()}
}
const results=[];
for (const p of positions){results.push(await probe(p))}
console.log(JSON.stringify({scope:'P00 actual Node/WASM UCI feasibility; no human likeness, browser engine, or rated play claim',package:'stockfish@19.0.2',variant:'lite-single',sha256:{js:hash(source),wasm:hash(wasm)},bytes:{js:source.length,wasm:wasm.length},node:process.version,nodesBudget:2000,results},null,2));
