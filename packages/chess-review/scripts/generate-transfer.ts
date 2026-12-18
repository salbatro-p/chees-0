import {writeFileSync} from 'node:fs';
import {canonicalFen,readPosition,applyLegalMove,parseUci} from '../../chess-domain/src/rules.ts';
import {ITEMS} from '../../chess-learn/src/content.ts';
import {fingerprint} from '../../chess-learn/src/fingerprint.ts';
import {goalAnswers} from '../src/review.ts';
import type {Goal} from '../src/review.ts';
const seen=new Set(ITEMS.map(i=>fingerprint(i.fen))),out:unknown[]=[];
let seed=0x1b9a3402;const random=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n};
function fenOf(p:Map<number,string>,turn:string){return Array.from({length:8},(_,r)=>Array.from({length:8},(_,c)=>p.get(r*8+c)??'1').join('').replace(/1+/g,m=>String(m.length))).join('/')+' '+turn+' - - 0 1'}
for(const goal of ['mate_one','avoid_mate_one'] as Goal[]){
 let count=0;
 for(let attempt=0;attempt<30000&&count<12;attempt++){
  const p=new Map<number,string>();const edge=[...Array(64).keys()].filter(i=>i%8===0||i%8===7||i<8||i>=56);
  const bk=edge[random(edge.length)]!,near=[...Array(64).keys()].filter(i=>{const d=Math.max(Math.abs(i%8-bk%8),Math.abs((i>>3)-(bk>>3)));return d>=2&&d<=4});
  p.set(bk,'k');p.set(near[random(near.length)]!,'K');
  const pieces=count%3===0?['Q','r']:count%3===1?['R','Q','b']:['Q','N','n'];
  for(const piece of pieces){const pool=[...Array(64).keys()].filter(i=>!p.has(i)&&Math.max(Math.abs(i%8-bk%8),Math.abs((i>>3)-(bk>>3)))<=4);p.set(pool[random(pool.length)]!,piece)}
  const flip=count%2===1,board=flip?new Map([...p].map(([i,v])=>[56-(i&56)+(i&7),v===v.toUpperCase()?v.toLowerCase():v.toUpperCase()])):p;
  const turn=goal==='mate_one'?(flip?'b':'w'):(flip?'w':'b');
  try{
   const fen=canonicalFen(fenOf(board,turn)),pos=readPosition(fen);
   if(pos.legal.length<3||seen.has(fingerprint(fen)))continue;
   const answers=goalAnswers(fen,goal);if(!answers.length||answers.length===pos.legal.length)continue;
   if(goal==='avoid_mate_one'&&(pos.check||pos.legal.some(m=>m.san.endsWith('#'))))continue;
   seen.add(fingerprint(fen));count++;
   out.push({id:'P04-'+goal+'-'+String(count).padStart(2,'0'),fen,goal,answers,source:'original-composed',seed:seed>>>0});
  }catch{}
 }
 if(count!==12)throw Error('not_enough:'+goal+':'+count);
 }
writeFileSync('packages/chess-review/data/transfer.json',JSON.stringify({version:1,items:out},null,2)+'\n');console.log('generated',out.length)
