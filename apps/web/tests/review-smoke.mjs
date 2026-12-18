import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
const dist=resolve('dist-web'),MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2','.wasm':'application/wasm'};
await readFile(resolve(dist,'engine/stockfish-19-lite-single.wasm'));
const server=createServer(async(req,res)=>{try{const path=new URL(req.url??'/','http://localhost').pathname,target=resolve(dist,'.'+(path==='/'?'/index.html':path));if(relative(dist,target).startsWith('..')){res.writeHead(403).end();return}const body=await readFile(target);res.writeHead(200,{'Content-Type':MIME[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:body)}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const evidence=process.env.REVIEW_EVIDENCE_DIR||'evidence/p04';await mkdir(evidence,{recursive:true});
const cases=[],errors=[],workers=[],requests=[];
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function open(w=1366,h=900,touch=false){const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:touch,isMobile:touch,deviceScaleFactor:1,locale:'ar'}),p=await ctx.newPage();connect(p);await p.goto(base);await p.locator('[data-square=e2]').waitFor();return {ctx,p}}
function connect(p){p.on('pageerror',e=>errors.push(e.message));p.on('worker',w=>workers.push(w.url()));p.on('request',r=>{if(r.url().includes('/engine/'))requests.push(r.url())})}
async function move(p,u){await p.locator('[data-square='+u.slice(0,2)+']').click();await p.locator('[data-square='+u.slice(2,4)+']').click()}
async function newGame(p,fen=''){await button(p,'مباراة جديدة').click();await p.getByLabel('FEN البداية').fill(fen);await button(p,'إنشاء المباراة').click();await p.getByRole('dialog').waitFor({state:'hidden'});await p.getByText('محفوظ محلياً',{exact:true}).waitFor()}
async function importPgn(p,pgn){await button(p,'استيراد PGN').click();await p.getByLabel('نص PGN').fill(pgn);await button(p,'استيراد واستبدال').click();await p.getByRole('dialog').waitFor({state:'hidden'})}
async function finished(p){await newGame(p,'7k/8/5KQ1/8/8/8/8/8 w - - 0 1');assert(await button(p,'مراجعة المباراة').isDisabled());await move(p,'f6e7');await p.getByTestId('status').getByText('تعادل',{exact:true}).waitFor();await button(p,'مراجعة المباراة').click();await p.getByRole('heading',{name:'مراجعة المباراة',exact:true}).waitFor()}
async function unlock(p){await move(p,'g6g7');await button(p,'تأكيد المحاولة وفتح التحليل').click()}
async function noOverflow(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
try{
 const {ctx,p}=await open();
 await finished(p);assert.equal(workers.length,0);assert.equal(requests.length,0);assert.equal(await p.getByTestId('review-evaluation').count(),0);assert.equal(await p.locator('.review-arrow').count(),0);assert(await button(p,'تأكيد المحاولة وفتح التحليل').isDisabled());
 await p.screenshot({path:evidence+'/self-review-1366.png',fullPage:true});await unlock(p);
 await p.getByText('فرصة مات بنقلة واحدة لم تُستغل',{exact:true}).waitFor();assert.equal(requests.length,0);
 cases.push({case:'Finished-only review; self proposal mandatory or explicit skip; no worker/PV/arrow before consent',pass:true});
 await button(p,'فحص المباراة').click();await p.getByTestId('review-evaluation').waitFor({timeout:25000});await button(p,'تحسين اللحظات الحرجة').click();await p.waitForFunction(()=>document.querySelector('[data-testid=review-evaluation]')?.innerText.includes('24,000'),{},{timeout:25000});
 assert(await p.locator('.review-pvs button').count()>=1);await p.locator('.review-pvs button').first().click();await p.locator('.review-arrow[data-uci]').waitFor();await button(p,'تقدم').click();assert(await p.locator('.branch-san button[aria-pressed=true]').count()===1);await button(p,'وضعية المباراة').click();await p.screenshot({path:evidence+'/review-1366.png',fullPage:true});
 cases.push({case:'Actual Worker preview/refinement, bounded mover-perspective scores, legal PV replay and arrow',pass:true});
 await move(p,'g6g7');await button(p,'تحقق من البديل بالمحرك').click();await p.locator('.review-alt p').last().waitFor();await p.waitForFunction(()=>document.querySelector('.review-alt')?.innerText.includes('خيارات متقاربة'));cases.push({case:'Alternative independently compared without rejecting exact mate solution',pass:true});
 await button(p,'حفظ لحظة التعلم').click();await button(p,'محفوظ في دفتر الأخطاء').waitFor();assert(await button(p,'محفوظ في دفتر الأخطاء').isDisabled());
 await p.getByRole('button',{name:'دفتر الأخطاء (1)',exact:true}).click();await p.locator('.notebook-list button').first().click();await button(p,'استرجاع الوضعية').click();await move(p,'f6e7');await p.getByRole('status').filter({hasText:'لم تحقق الهدف'}).waitFor();
 assert(await button(p,'استرجاع الوضعية').isDisabled());assert(await button(p,'اختبار في وضعية جديدة').isDisabled());
 const now=Date.now()+86400000+120000;await p.evaluate(now=>{Date.now=()=>now},now);
 // Reloading the persistent book restores the due card; advance simulated day in same document.
 await p.locator('.notebook-list button').first().click();await button(p,'استرجاع الوضعية').click();await move(p,'g6g7');await p.getByRole('status').filter({hasText:'إجابة صحيحة'}).waitFor();
 await button(p,'اختبار في وضعية جديدة').click();await p.getByText('حقق كش مات بنقلة واحدة.',{exact:true}).waitFor();await p.locator('.notebook-grid .review-board-wrap').waitFor();
 cases.push({case:'Durable personal card, duplicate disabled, wrong recall reschedules, simulated day unlocks correct recall and new position',pass:true});
 // Opened transfer persists before display. Reload and reopen same task.
 await p.reload();await button(p,'دفتر الأخطاء').click();await p.locator('.notebook-list').getByText('مات بنقلة واحدة',{exact:true}).click();await button(p,'استئناف اختبار جديد').click();await p.locator('.notebook-grid .review-board-wrap').waitFor();const t=JSON.parse(await readFile('packages/chess-review/data/transfer.json','utf8')).items[0];await move(p,t.answers[0]);await p.getByRole('status').filter({hasText:'تم تحقيق هدف'}).waitFor();assert(await button(p,'استئناف اختبار جديد').isDisabled());
 await p.screenshot({path:evidence+'/notebook-1366.png',fullPage:true});const dl=p.waitForEvent('download');await button(p,'تصدير الدفتر').click();assert.equal((await dl).suggestedFilename(),'atelier-error-notebook-v1.json');
 await button(p,'العودة للعب').click();await newGame(p);assert.equal(await p.locator('.moves .move').count(),0);await button(p,'دفتر الأخطاء').click();await p.locator('.notebook-list').getByText('مات بنقلة واحدة',{exact:true}).waitFor();
 cases.push({case:'Transfer exposure resumes after reload, one attempt only, notebook export and survives game replacement',pass:true});
 await button(p,'العودة للعب').click();await importPgn(p,'[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');await button(p,'مراجعة المباراة').click();await button(p,'لا أعرف، افتح التحليل').click();await p.locator('[data-ply="2"]').click();await p.getByText('النقلة سمحت برد يحقق مات فوراً',{exact:true}).waitFor();
 await p.getByRole('button',{name:'شاهد الرد',exact:true}).click();await button(p,'تقدم').click();await p.locator('.review-arrow[data-uci="d8h4"]').waitFor();await button(p,'تقدم').click();await button(p,'وضعية المباراة').click();
 const other=await ctx.newPage();connect(other);await other.goto(base);await button(other,'مراجعة المباراة').click();await button(other,'لا أعرف، افتح التحليل').click();await other.locator('[data-ply="2"]').click();await button(other,'حفظ لحظة التعلم').waitFor();await other.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.innerText==='حفظ لحظة التعلم'&&!b.disabled));
 await button(p,'حفظ لحظة التعلم').click();await button(p,'محفوظ في دفتر الأخطاء').waitFor();await button(other,'حفظ لحظة التعلم').click();await other.getByRole('alert').filter({hasText:'notebook_conflict'}).waitFor();await button(other,'استعادة الدفتر').click();await button(other,'محفوظ في دفتر الأخطاء').waitFor();await other.close();
 cases.push({case:'Multi-tab notebook compare-and-swap rejects stale save; recovery preserves one card',pass:true});
 cases.push({case:'Real imported complete game, critical white move, proved black reply and navigation',pass:true});
 // Stop a multi-ply analysis and verify new navigation does not publish stale result.
 await button(p,'فحص المباراة').click();await button(p,'إيقاف البحث').click();await p.locator('[data-ply="3"]').click();assert.equal(await p.locator('.review-kicker').innerText(),'الأسود · 2... Qh4#');await p.waitForTimeout(250);assert.equal(await p.locator('.review-kicker').innerText(),'الأسود · 2... Qh4#');
 cases.push({case:'Cancellation permits navigation; no stale published board',pass:true});
 await button(p,'العودة للعب').click();await importPgn(p,'[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n[Result "1-0"]\n\n1. a8=Q+ 1-0');await button(p,'مراجعة المباراة').click();await move(p,'a7a8');await p.getByRole('dialog',{name:'اختر الترقية'}).waitFor();await p.getByRole('dialog').getByRole('button',{name:'رخ',exact:true}).click();await p.getByText('a8=R+',{exact:true}).waitFor();await button(p,'تأكيد المحاولة وفتح التحليل').click();
 cases.push({case:'Review board explicit underpromotion self-review, before engine reveal',pass:true});
 await ctx.close();
 const missing=await open(390,844,true);await finished(missing.p);await button(missing.p,'لا أعرف، افتح التحليل').click();await missing.p.route('**/engine/stockfish-19-lite-single.js',r=>r.fulfill({status:404,body:'missing'}));await button(missing.p,'فحص المباراة').click();await missing.p.getByRole('alert').filter({hasText:'المحرك المحلي غير مجهز'}).waitFor();await button(missing.p,'حفظ لحظة التعلم').click();await button(missing.p,'محفوظ في دفتر الأخطاء').waitFor();await missing.ctx.close();cases.push({case:'Missing optional engine reports error; exact legal card remains usable offline',pass:true});
 for(const [w,h] of [[360,800],[390,844],[768,900],[1920,1080]]){
  const {ctx,p}=await open(w,h,w<800);await finished(p);await noOverflow(p);await unlock(p);await noOverflow(p);
  if(w===390)await p.screenshot({path:evidence+'/review-390.png',fullPage:true});cases.push({case:w+'×'+h+' review viewport; legal '+(w<800?'touch-emulated':'desktop')+' move and no horizontal overflow',pass:true});await ctx.close();
 }
 assert.equal(errors.length,0);assert(workers.length>=1);const report={scope:'Actual headless Chromium local worker; viewport/touch and clock simulation, no physical device claim',browser:browser.version(),cases,workerCount:workers.length,pageErrors:errors};
 await writeFile(evidence+'/browser-review.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}finally{await browser.close();await new Promise(r=>server.close(r))}
