import { performance } from 'node:perf_hooks';
import { cpus, totalmem, platform, arch, release } from 'node:os';
import { perft, START_FEN, RulesSpike } from '../src/rules-spike.ts';
function percentile(values:number[],p:number){const sorted=[...values].sort((a,b)=>a-b);return Number(sorted[Math.ceil(p*sorted.length)-1]!.toFixed(3))}
const records=[];
for(const [name,fen,depths] of [
 ['initial',START_FEN,[1,2,3,4]],['kiwipete','r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',[1,2,3]]
] as const){
 for(const depth of depths){const times:number[]=[];let nodes=0;
  for(let n=0;n<5;n++){const t=performance.now();nodes=perft(fen,depth);times.push(performance.now()-t)}
  records.push({name,depth,nodes,samples_ms:times.map(x=>Number(x.toFixed(3))),p50_ms:percentile(times,.5),p95_ms:percentile(times,.95)})
 }
}
const snapshotTimes:number[]=[];const g=new RulesSpike();
for(let i=0;i<200;i++){const t=performance.now();g.snapshot();snapshotTimes.push(performance.now()-t)}
console.log(JSON.stringify({scope:'P00 library feasibility; not product performance',environment:{node:process.version,platform:platform(),arch:arch(),kernel:release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalMemoryBytes:totalmem()},perft:records,initial_snapshot:{n:snapshotTimes.length,p50_ms:percentile(snapshotTimes,.5),p95_ms:percentile(snapshotTimes,.95)},memory:process.memoryUsage()},null,2));
