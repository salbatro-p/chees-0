import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
import bank from '../../../packages/chess-learn/data/items.json' with {type:'json'};
const byId=new Map(bank.items.map(i=>[i.id,i])),dist=resolve('dist-web'),MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url??'/','http://localhost').pathname,target=resolve(dist,'.'+(path==='/'?'/index.html':path));if(relative(dist,target).startsWith('..')){res.writeHead(403).end();return}
 const body=await readFile(target);res.writeHead(200,{'Content-Type':MIME[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:body)
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const evidence=process.env.LEARNING_EVIDENCE_DIR||'evidence/p03';await mkdir(evidence,{recursive:true});const cases=[],errors=[],engineRequests=[];
async function academy(p){await p.getByRole('button',{name:'الأكاديمية',exact:true}).click();await p.getByRole('heading',{name:'أكاديمية الشطرنج'}).waitFor({timeout:10000}).catch(async()=>{await p.getByTestId('learning-prompt').waitFor()})}
async function open(w=1366,h=900,touch=false){
 const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,locale:'ar',timezoneId:'Europe/Istanbul'}),p=await ctx.newPage();
 track(p);await p.goto(base);await p.locator('[data-square=e2]').waitFor();await academy(p);return {ctx,p}
}
function track(p){p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/engine/'))engineRequests.push(r.url())})}
async function payload(p){
 return p.evaluate(()=>new Promise((resolve,reject)=>{
  const r=indexedDB.open('checkmate-atelier-p03',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('learning','readonly'),get=tx.objectStore('learning').get('profile');get.onsuccess=()=>{resolve(JSON.parse(get.result.payload));db.close()};get.onerror=()=>reject(get.error)};r.onerror=()=>reject(r.error)
 }));
}
async function current(p){await p.getByTestId('learning-prompt').waitFor();const d=await payload(p),e=[...d.events].reverse().find(e=>e.type==='start');assert(e);return byId.get(e.itemId)}
async function solve(p,keyboard=false,touch=false){
 const i=await current(p),value=i.proof.answers[0];
 if(i.proof.mode==='choice')await p.getByRole('button',{name:i.proof.choices.find(c=>c.value===value).label,exact:true}).click();
 else{
  for(const sq of [value.slice(0,2),value.slice(2,4)]){
   const el=p.locator('[data-learning-square='+sq+']');
   if(keyboard){await el.focus();await el.press('Enter')}else if(touch)await el.tap();else await el.click();
  }
  if(value.length===5){await p.getByRole('group',{name:'ترقية البيدق'}).waitFor();await p.getByRole('button',{name:{q:'وزير',r:'رخ',b:'فيل',n:'حصان'}[value[4]],exact:true}).click()}
 }
 await p.getByTestId('attempt-feedback').waitFor();return i
}
async function dashboard(p){await p.getByRole('button',{name:'العودة للخطة'}).click();await p.getByRole('heading',{name:'أكاديمية الشطرنج'}).waitFor()}
async function practice(p,id){if(id)await p.getByRole('button',{name:id,exact:true}).click();await p.getByRole('button',{name:/تدريب المهارة/}).click();await p.getByTestId('learning-prompt').waitFor()}
try{
 const {ctx,p}=await open();
 assert.equal(await p.getByTestId('academy-independent').innerText(),'0');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.screenshot({path:evidence+'/academy-1366.png',fullPage:true});
 await p.getByLabel('ميزانية الجلسة').selectOption('60');await p.waitForFunction(async()=>document.querySelector('select[aria-label="ميزانية الجلسة"]')?.value==='60');
 const mins=(await p.getByTestId('plan-blocks').locator('strong').allTextContents()).map(x=>Number.parseInt(x));assert.equal(mins.reduce((a,b)=>a+b,0),60);
 await p.getByRole('button',{name:'ابدأ التشخيص'}).click();await current(p);assert.equal(await p.getByRole('button',{name:'تلميح',exact:true}).count(),0);
 await solve(p);assert((await p.getByTestId('attempt-feedback').innerText()).includes('تم تسجيل المحاولة المستقلة'));assert.equal(await p.locator('.answer-list').count(),0);
 await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'0');
 cases.push({case:'plan budget and independent diagnostic with no hints/solution disclosure',pass:true});
 await practice(p,'حركة القطع والأخذ');await p.getByRole('button',{name:'تلميح',exact:true}).click();await p.getByText('تلميح 1/2',{exact:true}).waitFor();await p.screenshot({path:evidence+'/exercise-1366.png',fullPage:true});
 await p.reload();await p.locator('[data-square=e2]').waitFor();await academy(p);await p.getByText('تلميح 1/2',{exact:true}).waitFor();
 await solve(p,true);assert((await p.getByTestId('attempt-feedback').innerText()).includes('لا تُضاف'));await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'0');
 cases.push({case:'hint durably committed before reveal; reload preserves assistance; keyboard correct does not increase independent evidence',pass:true});
 await practice(p,'حركة القطع والأخذ');await solve(p,true);assert((await p.getByTestId('attempt-feedback').innerText()).includes('دليل مستقل'));await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'1');
 const pre=await payload(p),startCount=pre.events.filter(e=>e.type==='start').length;
 assert.equal(pre.events.filter(e=>e.type==='submit').length,3);
 cases.push({case:'unassisted new attempt recorded exactly once; diagnostic and assisted not counted',pass:true});
 // Browser-only time change: due scheduler, no system clock changes.
 await p.clock.setFixedTime(new Date(Date.now()+86400000+60000));await p.reload();await p.locator('[data-square=e2]').waitFor();await academy(p);
 assert.equal(await p.getByTestId('academy-due').innerText(),'2');await p.getByRole('button',{name:'ابدأ المراجعة',exact:true}).click();await solve(p);await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'1');assert.equal(await p.getByTestId('academy-due').innerText(),'1');
 cases.push({case:'simulated UTC elapsed day triggers due review; successful review reschedules without new mastery',pass:true});
 await practice(p,'التبييت');await solve(p);await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'2');
 await practice(p,'الأخذ بالتجاوز والترقية');const special=await current(p);assert.equal(special.goal.kind,'promotion');await solve(p);await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'3');
 cases.push({case:'castling exercise and explicit promotion selection through actual board',pass:true});
 const download=p.waitForEvent('download');await p.getByRole('button',{name:'تصدير سجل التعلم'}).click();assert.equal((await download).suggestedFilename(),'atelier-learning-v1.json');
 // Concurrency: stale tab may not overwrite a different attempt.
 const stale=await ctx.newPage();track(stale);await stale.goto(base);await stale.locator('[data-square=e2]').waitFor();await academy(stale);
 await practice(p,'مات بنقلة واحدة');
 await stale.getByRole('button',{name:'حركة القطع والأخذ',exact:true}).click();await stale.getByRole('button',{name:/تدريب المهارة/}).click();await stale.getByRole('alert').waitFor();
 assert((await stale.getByRole('alert').innerText()).includes('learning_storage_conflict'));
 await stale.getByRole('button',{name:'استعادة المحفوظ'}).click();await stale.getByTestId('learning-prompt').waitFor();assert.equal((await current(stale)).skill,'F07');
 await p.getByRole('button',{name:'تجاوز الوضعية'}).click();await p.getByTestId('attempt-feedback').waitFor();await dashboard(p);assert.equal(await p.getByTestId('academy-independent').innerText(),'3');
 cases.push({case:'export, CAS multi-tab conflict, explicit recovery, skip does not add independent evidence',pass:true});await stale.close();
 // Match safety, timed game navigation disabled until explicit pause.
 await p.getByRole('button',{name:'العودة للعب',exact:true}).click();await p.getByRole('button',{name:'مباراة جديدة',exact:true}).click();
 await p.getByLabel('نظام الوقت',{exact:true}).selectOption('3+2');await p.getByRole('button',{name:'إنشاء المباراة'}).click();await p.getByRole('dialog').waitFor({state:'hidden'});
 await p.getByRole('button',{name:'ابدأ / استأنف'}).click();await p.getByRole('button',{name:'إيقاف مؤقت'}).waitFor();
 assert(await p.getByRole('button',{name:'الأكاديمية',exact:true}).isDisabled());
 await p.locator('[data-square=e2]').click();await p.locator('[data-square=e4]').click();await p.waitForFunction(()=>document.querySelectorAll('.moves .move').length===1);
 await p.getByRole('button',{name:'إيقاف مؤقت'}).click();await p.getByRole('button',{name:'ابدأ / استأنف'}).waitFor();
 await academy(p);await p.getByRole('button',{name:'العودة للعب',exact:true}).click();assert.equal(await p.locator('[data-square=e4] .piece').count(),1);assert(await p.getByRole('button',{name:'ابدأ / استأنف'}).isVisible());
 cases.push({case:'running timed match blocks academy; explicit pause preserves move and clock state',pass:true});await ctx.close();
 for(const [w,h] of [[390,844],[360,800]]){
  const {ctx:mobile,p:m}=await open(w,h,true);assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(w===390)await m.screenshot({path:evidence+'/academy-390.png',fullPage:true});
  await practice(m,'حركة القطع والأخذ');assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(w===390)await m.screenshot({path:evidence+'/exercise-390.png',fullPage:true});
  await solve(m,false,true);await dashboard(m);assert.equal(await m.getByTestId('academy-independent').innerText(),'1');
  cases.push({case:w+'×'+h+' touch-emulated dashboard and board, no horizontal overflow',pass:true});await mobile.close();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(engineRequests,[]);
 const report={scope:'Real headless Chromium; browser-only clock simulation and touch emulation; no physical device or educational outcome claim',browser:browser.version(),cases,engineRequests,pageErrors:errors};
 await writeFile(evidence+'/browser-learning.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();server.close()}
