import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
const dist=resolve('dist-web');const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url??'/','http://localhost').pathname,target=resolve(dist,'.'+(path==='/'?'/index.html':path));if(relative(dist,target).startsWith('..')){res.writeHead(403).end();return}res.writeHead(200,{'Content-Type':MIME[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(await readFile(target))}
 catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert(address&&typeof address!=='string');
const base='http://127.0.0.1:'+address.port, browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const cases=[],errors=[],evidence=process.env.BROWSER_EVIDENCE_DIR??'evidence/p01';await mkdir(evidence,{recursive:true});
async function waitSaved(p){await p.getByText('محفوظ محلياً',{exact:true}).waitFor()}
async function startNew(p,fen='',tc='untimed'){
 await p.getByRole('button',{name:'مباراة جديدة',exact:true}).click();await p.getByRole('dialog').waitFor();
 await p.getByLabel('نظام الوقت',{exact:true}).selectOption(tc);await p.getByLabel('FEN البداية',{exact:true}).fill(fen);
 await p.getByRole('button',{name:'إنشاء المباراة'}).click();await p.getByRole('dialog').waitFor({state:'hidden'});await waitSaved(p)
}
async function openPGN(p,raw,valid=true){
 await p.getByRole('button',{name:'استيراد PGN'}).click();await p.getByLabel('نص PGN').fill(raw);await p.getByRole('button',{name:'استيراد واستبدال'}).click();
 if(valid){await p.getByRole('dialog').waitFor({state:'hidden'});await waitSaved(p)}
 else{await p.getByRole('dialog').getByRole('alert').waitFor();await p.getByRole('dialog').getByRole('button',{name:'إلغاء'}).click()}
}
try{
 for(const [w,h,mobile] of [[1366,900,false],[768,1024,false],[390,844,true],[360,800,true]]){
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:mobile,isMobile:mobile,locale:'ar'});
  page.on('pageerror',e=>errors.push(e.message));await page.goto(base);await page.locator('[data-square=e2]').waitFor();
  assert.equal(await page.locator('.square').count(),64);assert.equal(await page.locator('.board .piece').count(),32);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+w);
  const move=async(a,b)=>{for(const s of [a,b]){const loc=page.locator('[data-square='+s+']');if(mobile)await loc.tap();else await loc.click()}await waitSaved(page)};
  await move('e2','e4');assert((await page.getByTestId('status').innerText()).includes('الأسود'));assert((await page.locator('.moves').innerText()).includes('e4'));
  await move('e7','e5');await page.reload();await page.locator('[data-square=e4]').waitFor();assert.equal(await page.locator('[data-square=e4] .piece').count(),1);assert((await page.locator('.moves').innerText()).includes('e5'));
  await page.locator('[data-square=g1]').focus();await page.locator('[data-square=g1]').press('ArrowLeft');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-square')),'f1');
  await page.getByRole('button',{name:'اقلب الرقعة'}).click();assert.equal(await page.locator('.square').first().getAttribute('data-square'),'h1');
  await page.getByRole('button',{name:'اقلب الرقعة'}).click();await page.getByLabel('المظهر').selectOption('light');assert.equal(await page.locator('.app').getAttribute('data-theme'),'light');await page.getByLabel('المظهر').selectOption('studio');
  if(w===1366||w===390)await page.screenshot({path:evidence+'/board-'+w+'.png',fullPage:true});
  cases.push({viewport:[w,h],touchEmulated:mobile,case:'legal commits, IndexedDB reload, SAN, keyboard, flip, themes, no horizontal overflow',pass:true});await page.close()
 }
 const ctx=await browser.newContext({viewport:{width:1366,height:900},locale:'ar'});const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(base);await p.locator('[data-square=e2]').waitFor();
 await startNew(p,'7k/P7/8/8/8/8/8/7K w - - 0 1','10+5');assert((await p.getByTestId('status').innerText()).includes('متوقفة'));
 await p.getByRole('button',{name:'ابدأ / استأنف'}).click();await waitSaved(p);
 await p.locator('[data-square=a7]').click();await p.locator('[data-square=a8]').click();const modal=p.getByRole('dialog');await modal.waitFor();assert.equal(await modal.getByRole('button',{name:'حصان',exact:true}).count(),1);
 await p.screenshot({path:evidence+'/promotion.png',fullPage:true});
 await modal.getByRole('button',{name:'وزير',exact:true}).click();await modal.waitFor({state:'hidden'});await waitSaved(p);assert((await p.locator('[data-square=a8]').getAttribute('aria-label')).includes('وزير'));
 await p.reload();await p.getByTestId('status').waitFor();assert((await p.getByTestId('status').innerText()).includes('متوقفة'));assert((await p.locator('[data-square=a8]').getAttribute('aria-label')).includes('وزير'));
 await openPGN(p,'[Result "0-1"]\n\n1. e4 1-0',false);assert((await p.locator('[data-square=a8]').getAttribute('aria-label')).includes('وزير'));
 await openPGN(p,'[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');assert((await p.getByTestId('status').innerText()).includes('كش مات'));
 const dlPromise=p.waitForEvent('download');await p.getByRole('button',{name:'تصدير PGN'}).click();const dl=await dlPromise;assert.equal(dl.suggestedFilename(),'atelier-game.pgn');
 // Reload terminal state, no additional move accepted.
 await p.reload();await p.getByTestId('status').waitFor();assert((await p.getByTestId('status').innerText()).includes('كش مات'));
 cases.push({case:'timed start, explicit promotion, reload paused preserving queen, invalid PGN preserves state, valid PGN mate, file export, terminal reload',pass:true});
 // Multi-tab conflict: same stored revision, first commits and second must reject.
 await startNew(p);const other=await p.context().newPage();other.on('pageerror',e=>errors.push(e.message));await other.goto(base);await other.locator('[data-square=e2]').waitFor();
 await p.locator('[data-square=e2]').click();await p.locator('[data-square=e4]').click();await waitSaved(p);
 await other.locator('[data-square=d2]').click();await other.locator('[data-square=d4]').click();await other.getByRole('alert').waitFor();
 assert.equal(await other.locator('[data-square=d2] .piece').count(),1);await other.reload();await other.locator('[data-square=e4]').waitFor();assert.equal(await other.locator('[data-square=e4] .piece').count(),1);
 cases.push({case:'two-tab stale write is rejected, winning durable commit restored',pass:true});await p.close();await other.close();
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scope:'Local desktop Chromium, touch and viewport emulated; no physical-phone certification',version:browser.version(),cases,pageErrors:errors},null,2));
}finally{await browser.close();server.close()}
