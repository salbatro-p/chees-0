// Opt-in, local development only. No external fetch or redistribution by this script.
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const root=process.env.STOCKFISH_PACKAGE;
if(!root)throw Error('Set STOCKFISH_PACKAGE to local stockfish@19.0.2 package directory');
const p=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
if(p.name!=='stockfish'||p.version!=='19.0.2')throw Error('incorrect_engine_package');
const files={
 'stockfish-19-lite-single.js':'2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c',
 'stockfish-19-lite-single.wasm':'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'
};
const verified=[];
for(const [name,sha256] of Object.entries(files)){
 const data=await readFile(resolve(root,'bin',name));
 if(createHash('sha256').update(data).digest('hex')!==sha256)throw Error('unexpected_engine_hash: '+name);
 verified.push({name,data,sha256});
}
const dest=resolve('apps/web/public/engine');
await mkdir(dest,{recursive:true});
for(const f of verified)await writeFile(resolve(dest,f.name),f.data);
await writeFile(resolve(dest,'Copying.txt'),await readFile(resolve(root,'Copying.txt')));
await writeFile(resolve(dest,'PROVENANCE.txt'),'stockfish@19.0.2 lite-single; GPL-3.0. Local development only.\nSource/release: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2\nUpstream: https://github.com/official-stockfish/Stockfish\n'+verified.map(f=>f.sha256+'  '+f.name).join('\n')+'\n');
console.log('Verified local engine staged; do not publish this build without distribution review.');
