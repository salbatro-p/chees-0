import {readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {allocate,analyzePilot,analyzeUsability,planSample} from '../src/p07-pilot.ts';
import {assignmentCode} from '../src/p07-state.ts';
const [command,input,output]=process.argv.slice(2);if(!command||!input||!output)throw Error('Usage: npm run pilot:p07 -- allocate|analyze|usability|power input.json output.json');
const d=JSON.parse(readFileSync(input,'utf8'));let result:unknown;
if(command==='allocate'){const seed=d.seed??(randomBytes(4).readUInt32LE()||1);const allocation=allocate(d.roster,seed);result={...allocation,codes:allocation.assignments.map(a=>({id:a.id,code:assignmentCode(a)}))}}
else if(command==='analyze')result=analyzePilot(d.allocation,d.summaries,d.bootstrapSeed??87123);
else if(command==='usability')result=analyzeUsability(d.participants,d.observations);
else if(command==='power')result=planSample(d.sdPercentagePoints,d.minDifference,d.dropout);
else throw Error('unknown_command');
writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log('Wrote',output);
