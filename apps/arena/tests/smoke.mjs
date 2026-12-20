import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ArenaStore } from '../../online/store.mjs';
import { arenaServer } from '../../online/server.mjs';
const dir=mkdtempSync(join(tmpdir(),'atelier-p09-')),evidence=process.env.P09_EVIDENCE_DIR;
const store=new ArenaStore(join(dir,'arena.sqlite')),a=store.createAccount('Ivory'),b=store.createAccount('Onyx');
const server=arenaServer(store);await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
const errors=[],checks=[];
const ctxA=await browser.newContext({viewport:{width:1366,height:980}}),ctxB=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctxA.newPage(),q=await ctxB.newPage();
for(const page of [p,q]){page.on('pageerror',e=>errors.push(e.message));page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().includes('ERR_INTERNET_DISCONNECTED')&&!msg.text().includes('ERR_FAILED'))errors.push(msg.text())})}
const wait=async(page,text)=>page.getByText(text,{exact:true}).first().waitFor({timeout:10000});
const btn=(page,name)=>page.getByRole('button',{name,exact:true});
const login=async(page,credential)=>{await page.goto(url);await page.locator('#credential').fill(credential);await btn(page,'دخول').click();await page.locator('.lobby,.match').waitFor()};
const move=async(page,from,to)=>{await page.locator('[data-square="'+from+'"]').click();await page.locator('[data-square="'+to+'"]').click()};
async function screenshot(page,name){if(evidence){mkdirSync(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'.png'),fullPage:true,animations:'disabled'})}}
async function measure(page,width){await page.setViewportSize({width,height:width<800?844:980});await page.waitForTimeout(100);
 const result=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,board:document.querySelector('.board')?.getBoundingClientRect().width??null,broken:[...document.images].filter(i=>!i.complete||!i.naturalWidth).length}));
 assert.ok(result.scroll<=result.width+1,JSON.stringify(result));assert.equal(result.broken,0);checks.push({type:'viewport',requested:width,...result});}
try{
 await p.goto(url);await p.locator('#credential').waitFor();await p.evaluate(()=>document.fonts.ready);await screenshot(p,'login-1366');
 await login(p,a.credential);await login(q,b.credential);
 await btn(p,'تنافسية تجريبية').click();await btn(p,'5+3').click();await btn(p,'إنشاء دعوة').click();await wait(p,'في انتظار الخصم');
 const code=await p.getByLabel('رمز الدعوة الخاص').inputValue();assert.match(code,/^[a-f0-9]{32}$/);
 await q.locator('#invite').fill(code);await btn(q,'انضمام').click();await wait(q,'المباراة جارية');await wait(p,'المباراة جارية');
 assert.equal(await p.locator('[data-square="a8"]').first().getAttribute('data-square'),'a8');assert.equal(await q.locator('.square').first().getAttribute('data-square'),'h1');
 await move(p,'e2','e4');await q.locator('.move-row').getByText('e4',{exact:true}).waitFor();
 await move(q,'e7','e5');await p.locator('.move-row').getByText('e5',{exact:true}).waitFor();
 await move(p,'g1','f3');await q.locator('.move-row').getByText('Nf3',{exact:true}).waitFor();
 await move(q,'b8','c6');await p.locator('.move-row').getByText('Nc6',{exact:true}).waitFor();
 checks.push({type:'live_two_contexts',plies:4,white:store.read(a.id,code).body.state.fen,black:store.read(b.id,code).body.state.fen});
 for(const width of [360,390,768,1366,1920])await measure(p,width);
 await p.setViewportSize({width:1366,height:768});await p.waitForTimeout(100);const ownBottom=await p.locator('.board-side .player').last().evaluate(el=>el.getBoundingClientRect().bottom);assert.ok(ownBottom<=768, String(ownBottom));checks.push({type:'desktop_clock_visible',height:768,ownBottom});await p.evaluate(()=>document.fonts.ready);await screenshot(p,'arena-1366');
 await q.evaluate(()=>document.fonts.ready);await screenshot(q,'arena-390');
 const before=store.read(a.id,code).body.state.clock.w;await ctxA.setOffline(true);await wait(p,'إعادة الاتصال');await p.waitForTimeout(1000);const after=store.read(b.id,code).body.state.clock.w;assert.ok(after<before-900);
 assert.equal(await p.locator('[data-square="f3"]').isDisabled(),true);await screenshot(p,'reconnect-1366');
 await ctxA.setOffline(false);await wait(p,'متصل');await p.reload();await p.locator('#credential').fill(a.credential);await btn(p,'دخول').click();await wait(p,'المباراة جارية');assert.equal(await p.locator('.move-row').count(),2);checks.push({type:'reconnect',chargedMs:before-after,revision:store.read(a.id,code).body.state.revision});
 await btn(p,'عرض التعادل').click();await wait(q,'عرض خصمك تعادلاً.');await btn(q,'قبول').click();await wait(p,'المباراة انتهت');await wait(q,'المباراة انتهت');assert.equal(store.read(a.id,code).body.state.result.score,'1/2-1/2');assert.equal(store.account(a.id).ratedGames,1);
 await screenshot(p,'result-1366');
 await btn(q,'الإبلاغ عن مخالفة').click();await q.getByLabel('تفاصيل البلاغ').fill('Test report for human review');await btn(q,'إرسال للمراجعة البشرية').click();await wait(q,'الحالة: قيد المراجعة');const r=store.read(b.id,code).body.state.report;assert.ok(r);store.review(r.id,'No substantiated finding');await wait(q,'الحالة: تمت المراجعة');await q.getByLabel('تفاصيل الاعتراض').fill('Please review again');await btn(q,'إرسال اعتراض').click();await wait(q,'الحالة: قيد مراجعة الاعتراض');checks.push({type:'report_and_appeal',state:store.read(b.id,code).body.state.report.state});
 // Confirm zero access to local analysis, worker or engine at the arena origin.
 const forbidden=await p.evaluate(async()=>Promise.all(['/engine/stockfish.js','/sw.js','/api/p09/analysis'].map(async path=>({path,status:(await fetch(path)).status}))));
 assert.deepEqual(forbidden.map(x=>x.status),[404,404,401]);checks.push({type:'isolation',forbidden});
 // Expected fetch errors from the intentional forbidden probe aren't page failures.
 assert.deepEqual(errors.filter(x=>!x.includes('404 (Not Found)')&&!x.includes('401 (Unauthorized)')),[]);
 const result={status:'PASS',checks,unexpectedErrors:[]};console.log(JSON.stringify(result,null,2));if(evidence)writeFileSync(join(evidence,'browser-results.json'),JSON.stringify(result,null,2)+'\n');
}finally{await browser.close();await new Promise(r=>server.close(r));store.close();rmSync(dir,{recursive:true,force:true})}
