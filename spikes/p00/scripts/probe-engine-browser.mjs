// Experimental, local-only serving of an externally installed engine. No engine in the bundle.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { Chess } from 'chess.js';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const entry=process.env.STOCKFISH_JS;
if(!entry)throw new Error('Set STOCKFISH_JS to stockfish@19.0.2 lite-single JS file');
const js=await readFile(resolve(entry)), wasm=await readFile(resolve(dirname(entry),'stockfish-19-lite-single.wasm'));
const baseFen=new Chess().fen();
const mateFen='7k/8/5KQ1/8/8/8/8/8 w - - 0 1';
const endFen='7k/6Q1/6K1/8/8/8/8/8 b - - 0 1';
const server=createServer((req,res)=>{
 if(req.url==='/stockfish-19-lite-single.js')res.writeHead(200,{'Content-Type':'text/javascript'}).end(js);
 else if(req.url==='/stockfish-19-lite-single.wasm')res.writeHead(200,{'Content-Type':'application/wasm'}).end(wasm);
 else if(req.url==='/')res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>P00 engine worker probe</title>');
 else res.writeHead(404).end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const address=server.address();assert(address&&typeof address!=='string');
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
try{
 const page=await browser.newPage();
 await page.goto('http://127.0.0.1:'+address.port);
 const result=await page.evaluate(async({positions})=>{
  const t=performance.now();
  const worker=new Worker('/stockfish-19-lite-single.js');
  const transcript=[];
  worker.addEventListener('message',e=>transcript.push(String(e.data)));
  const send=x=>worker.postMessage(x);
  function wait(command,predicate,deadline=12000){
   return new Promise((resolve,reject)=>{
    let timer;
    const onMessage=e=>{const lines=String(e.data).split(/\r?\n/);const match=lines.find(predicate);if(match){cleanup();resolve(match)}};
    const onError=e=>{cleanup();reject(new Error('worker error '+e.message))};
    const cleanup=()=>{clearTimeout(timer);worker.removeEventListener('message',onMessage);worker.removeEventListener('error',onError)};
    worker.addEventListener('message',onMessage);worker.addEventListener('error',onError);
    timer=setTimeout(()=>{cleanup();reject(new Error('timeout '+command))},deadline);
    if(command)send(command);
   })
  }
  try{
   await wait('uci',x=>x==='uciok');
   send('setoption name Hash value 8');await wait('isready',x=>x==='readyok');
   const readyMs=performance.now()-t,rows=[];
   for (const p of positions){
    send('position fen '+p.fen);
    const start=performance.now();const line=await wait('go nodes 2000',x=>x.startsWith('bestmove '));
    rows.push({name:p.name,move:line.split(/\s+/)[1],search_ms:Number((performance.now()-start).toFixed(3))});
   }
   // Test stop + drain, followed by a new position. No simultaneous search.
   send('position fen '+positions[0].fen);
   await wait('go infinite',x=>x.startsWith('info depth '));
   const stopStart=performance.now();
   const stopped=await wait('stop',x=>x.startsWith('bestmove '));
   await wait('isready',x=>x==='readyok');
   const stopAndReadyMs=performance.now()-stopStart;
   send('position fen '+positions[1].fen);
   const resumed=await wait('go nodes 2000',x=>x.startsWith('bestmove '));
   return {ready_ms:Number(readyMs.toFixed(3)),crossOriginIsolated,rows,stop:{bestmove:stopped.split(/\s+/)[1],stop_and_ready_ms:Number(stopAndReadyMs.toFixed(3)),nextPositionMove:resumed.split(/\s+/)[1]},transcript};
  }finally{worker.terminate()}
 },{positions:[{name:'initial',fen:baseFen},{name:'mate_in_one',fen:mateFen},{name:'checkmate',fen:endFen}]});
 function legal(fen,move){const g=new Chess(fen),moves=g.moves({verbose:true}).map(m=>m.from+m.to+(m.promotion??''));return moves.length?moves.includes(move):['(none)','0000'].includes(move)}
 const fens={initial:baseFen,mate_in_one:mateFen,checkmate:endFen};
 for(const row of result.rows)assert(legal(fens[row.name],row.move),JSON.stringify(row));
 assert(legal(baseFen,result.stop.bestmove));assert(legal(mateFen,result.stop.nextPositionMove));
 console.log(JSON.stringify({scope:'Real Chromium Web Worker with local WASM; no engine in app bundle; not mobile performance certification',browser:browser.version(),package:'stockfish@19.0.2',hashes:{js:createHash('sha256').update(js).digest('hex'),wasm:createHash('sha256').update(wasm).digest('hex')},legal:true,...result},null,2));
}finally{await browser.close();server.close()}
