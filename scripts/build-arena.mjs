import { cp, readdir, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const root=resolve('dist-arena');
for(const dir of ['pieces','fonts']){
 await mkdir(resolve(root,'art',dir),{recursive:true});
 for(const name of await readdir(resolve('apps/web/public/art',dir)))if((dir==='pieces'&&/^studio-[wb]-[kqrbnp]\.svg$/.test(name))||(dir==='fonts'&&/\.(woff2|txt)$/.test(name)))await cp(resolve('apps/web/public/art',dir,name),resolve(root,'art',dir,name));
}
const entries=await readdir(root,{recursive:true});
if(entries.some(p=>/engine|stockfish|service.worker|offline/i.test(p)))throw Error('arena_build_contamination');
console.log('Arena isolated runtime:',entries.length,'entries');
