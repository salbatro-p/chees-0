import type {Opponent,ProfileId} from '../../chess-domain/src/opponent.ts';
import type {PV,SearchResult} from './types.ts';
export const PROFILES=Object.freeze({
 explore:Object.freeze({nodes:1200,multiPV:4,maxLossCp:110,label:'استكشاف'}),
 balanced:Object.freeze({nodes:6000,multiPV:4,maxLossCp:45,label:'متوازن'}),
 challenge:Object.freeze({nodes:20000,multiPV:3,maxLossCp:0,label:'تحدٍ'})
}) satisfies Record<ProfileId,{nodes:number;multiPV:number;maxLossCp:number;label:string}>;
function mix(seed:number,ply:number){let n=(seed^Math.imul(ply+1,0x9e3779b9))>>>0;n^=n>>>16;n=Math.imul(n,0x21f0aaad);n^=n>>>15;n=Math.imul(n,0x735a2d97);return ((n^n>>>15)>>>0)/4294967296}
const tactical=(pv:PV)=>/[x+#]/.test(pv.san[0]??'');
/** Only exact, same-depth validated candidates; never prefer a mate loss or discard a proven winning mate. */
export function choose(result:SearchResult,opponent:Opponent,ply:number):string{
 const best=result.bestmove;if(!best||!result.snapshot.legal.includes(best))throw Error('missing_legal_bestmove');
 const profile=PROFILES[opponent.profile];
 if(profile.maxLossCp===0)return best;
 const root=result.lines.find(p=>p.rank===1);
 if(!root||root.uci[0]!==best||root.score.kind!=='cp'||root.score.bound!=='exact')return best;
 const eligible=result.lines.filter(p=>p.depth===root.depth&&p.score.kind==='cp'&&p.score.bound==='exact'&&p.score.value<=root.score.value&&root.score.value-p.score.value<=profile.maxLossCp&&result.snapshot.legal.includes(p.uci[0]!));
 if(!eligible.length)return best;
 const weights=eligible.map(p=>1+(opponent.style==='initiative'&&tactical(p)?2:0));
 let cursor=mix(opponent.seed,ply)*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<eligible.length;i++){cursor-=weights[i]!;if(cursor<0)return eligible[i]!.uci[0]!}
 return best;
}
