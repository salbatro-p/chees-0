import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
import {INITIAL_FEN,perft} from '../src/rules.ts';
const corpus=[
 ['initial',INITIAL_FEN,[1,20,400,8902,197281]],
 ['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',[1,48,2039,97862,4085603]],
 ['position3','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',[1,14,191,2812,43238]],
 ['position4','r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',[1,6,264,9467,422333]]
] as const;
const positions=corpus.map(([name,fen,expected])=>({name,fen,depths:expected.map((n,depth)=>{const start=performance.now(),actual=perft(fen,depth);return {depth,expected:n,actual,pass:actual===n,elapsedMs:Math.round((performance.now()-start)*100)/100}})}));
const pass=positions.every(p=>p.depths.every(d=>d.pass));
const result={scope:'Production chess.js adapter; perft correctness, elapsedMs is local observation not a performance SLA',source:'https://www.chessprogramming.org/Perft_Results',node:process.version,platform:process.platform,arch:process.arch,pass,positions};
writeFileSync('evidence/p01/perft.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));if(!pass)process.exitCode=1;
