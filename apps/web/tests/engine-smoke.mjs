import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
const dist=resolve('dist-web');await readFile(resolve(dist,'engine/stockfish-19-lite-single.wasm'));
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url??'/','http://localhost').pathname,target=resolve(dist,'.'+(path==='/'?'/index.html':path));
 if(relative(dist,target).startsWith('..')){res.writeHead(403).end();return}
 const body=await readFile(target);res.writeHead(200,{'Content-Type':MIME[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:body);
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const address=server.address(),base='http://127.0.0.1:'+address.port;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const cases=[],errors=[],workers=[];const evidence=process.env.ENGINE_EVIDENCE_DIR||'evidence/p02';await mkdir(evidence,{recursive:true});
async function open(w=1366,h=900,touch=false){
 const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,locale:'ar'}),p=await ctx.newPage();
 p.on('pageerror',e=>errors.push(e.message));p.on('worker',w=>workers.push(w.url()));await p.goto(base);await p.locator('[data-square=e2]').waitFor();return {ctx,p}
}
async function newGame(p,{mode='local',human='w',profile='balanced',style='balanced',tc='untimed',fen='',valid=true}={}){
 await p.getByRole('button',{name:'مباراة جديدة',exact:true}).click();
 await p.getByLabel('نوع المباراة',{exact:true}).selectOption(mode);
 if(mode==='engine'){await p.getByLabel('لون اللاعب').selectOption(human);await p.getByLabel('مستوى البحث').selectOption(profile);if(profile==='challenge'){assert(await p.getByLabel('أسلوب الاختيار').isDisabled());assert.equal(await p.getByLabel('أسلوب الاختيار').inputValue(),'balanced')}else await p.getByLabel('أسلوب الاختيار').selectOption(style)}
 await p.getByLabel('نظام الوقت').selectOption(tc);await p.getByLabel('FEN البداية').fill(fen);
 await p.getByRole('button',{name:'إنشاء المباراة'}).click();
 if(valid){await p.getByRole('dialog').waitFor({state:'hidden'});await p.getByText('محفوظ محلياً',{exact:true}).waitFor()}
 else{await p.getByRole('dialog').getByRole('alert').waitFor();await p.getByRole('dialog').getByRole('button',{name:'إلغاء'}).click()}
}
async function move(p,a,b){await p.locator('[data-square='+a+']').click();await p.locator('[data-square='+b+']').click()}
async function plies(p,n){await p.waitForFunction(n=>document.querySelectorAll('.moves .move').length===n,n)}
try{
 const {ctx,p}=await open();
 await p.getByRole('button',{name:'تحليل بثلاثة مسارات'}).click();await p.getByTestId('analysis-result').waitFor({timeout:20000});assert(await p.locator('.pv-row').count()>=1);
 assert.equal(await p.locator('.moves .move').count(),0);
 await p.screenshot({path:evidence+'/analysis-1366.png',fullPage:true});
 await move(p,'e2','e4');await plies(p,1);await p.getByTestId('analysis-result').waitFor({state:'hidden'});cases.push({case:'actual worker MultiPV analysis, no board mutation, invalidates on move',pass:true});
 await newGame(p,{mode:'engine',profile:'balanced',style:'initiative'});
 await move(p,'e2','e4');await plies(p,2);assert((await p.getByTestId('status').innerText()).includes('الأبيض'));
 assert.equal(await p.getByRole('button',{name:'تحليل بثلاثة مسارات'}).count(),0);
 await p.reload();await plies(p,2);assert((await p.locator('.engine-strip').innerText()).includes('مبادرة'));await p.screenshot({path:evidence+'/simulator-1366.png',fullPage:true});
 cases.push({case:'real reply, opponent profile fixed after reload, analysis unavailable live',pass:true});
 await newGame(p,{mode:'engine',human:'b',profile:'explore'});await plies(p,1);assert.equal(await p.locator('.square').first().getAttribute('data-square'),'h1');assert((await p.getByTestId('status').innerText()).includes('الأسود'));
 cases.push({case:'engine starts as White; human Black orientation and turn',pass:true});
 // New context, delay actual worker script so replacement demonstrably happens during startup.
 await ctx.close();const c2=await open(),q=c2.p;
 let delayed=false;
 await q.route('**/engine/stockfish-19-lite-single.js',async route=>{if(route.request().method()==='HEAD')return route.continue();delayed=true;await new Promise(r=>setTimeout(r,900));try{await route.continue()}catch{}});
 await newGame(q,{mode:'engine',human:'b',profile:'challenge'});
 await q.getByText('المحرك يحسب النقلات…').waitFor();
 await q.waitForFunction(()=>true); // the actual worker may not issue its request before we replace; poll from host
 for(let i=0;i<15&&!delayed;i++)await new Promise(r=>setTimeout(r,20));
 assert(delayed);
 // Board click while engine turn cannot commit a human-selected White move.
 await move(q,'e2','e4');assert.equal(await q.locator('.moves .move').count(),0);
 await newGame(q,{mode:'local'});await new Promise(r=>setTimeout(r,1200));await plies(q,0);assert((await q.getByTestId('status').innerText()).includes('الأبيض'));cases.push({case:'replace match during actual worker startup; stale result not committed; human cannot play bot color',pass:true});
 await q.unroute('**/engine/stockfish-19-lite-single.js');
 // Reject unavailable installation before replacing the active game.
 await move(q,'d2','d4');await plies(q,1);
 await q.route('**/engine/stockfish-19-lite-single.js',route=>route.fulfill({status:404,body:'missing'}));
 await newGame(q,{mode:'engine',valid:false});await plies(q,1);await q.unroute('**/engine/stockfish-19-lite-single.js');
 cases.push({case:'missing engine preflight preserves saved game',pass:true});
 // Worker failure after successful HEAD, then explicit retry.
 await q.route('**/engine/stockfish-19-lite-single.js',route=>route.request().method()==='HEAD'?route.continue():route.fulfill({status:500,body:'failed'}));
 await newGame(q,{mode:'engine',human:'b'});await q.getByRole('button',{name:'إعادة المحاولة'}).waitFor({timeout:20000});await plies(q,0);
 await q.unroute('**/engine/stockfish-19-lite-single.js');await q.getByRole('button',{name:'إعادة المحاولة'}).click();await plies(q,1);cases.push({case:'worker failure, no silent fallback, retry real move',pass:true});
 // Pause a timed simulation while the worker is loading; resume with same fixed profile.
 await q.route('**/engine/stockfish-19-lite-single.js',async route=>{if(route.request().method()==='HEAD')return route.continue();await new Promise(r=>setTimeout(r,650));try{await route.continue()}catch{}});
 await newGame(q,{mode:'engine',human:'b',tc:'3+2',profile:'explore'});
 await q.getByRole('button',{name:'ابدأ / استأنف'}).click();await q.getByText('المحرك يحسب النقلات…').waitFor();
 await q.getByRole('button',{name:'إيقاف مؤقت'}).click();await q.getByRole('button',{name:'ابدأ / استأنف'}).waitFor();await new Promise(r=>setTimeout(r,900));await plies(q,0);
 await q.unroute('**/engine/stockfish-19-lite-single.js');await q.getByRole('button',{name:'ابدأ / استأنف'}).click();await plies(q,1);assert((await q.getByTestId('status').innerText()).includes('الأسود'));
 cases.push({case:'timed game pause cancels pending engine turn; resume commits legal move',pass:true});
 await c2.ctx.close();
 const mobile=await open(390,844,true);
 await newGame(mobile.p,{mode:'engine',human:'w',profile:'explore'});
 await mobile.p.locator('[data-square=e2]').tap();await mobile.p.locator('[data-square=e4]').tap();await plies(mobile.p,2);
 assert(await mobile.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await mobile.p.screenshot({path:evidence+'/simulator-390.png',fullPage:true});cases.push({case:'390×844 touch-emulated real engine response and no horizontal overflow',pass:true});await mobile.ctx.close();
 assert.deepEqual(errors,[]);assert(workers.some(x=>x.includes('stockfish-19-lite-single.js')));
 const report={scope:'Real Chromium worker, locally provisioned WASM; mobile viewport/touch emulated',browser:browser.version(),cases,workerStarts:workers.length,pageErrors:errors};
 await writeFile(evidence+'/browser-engine.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server.close()}
