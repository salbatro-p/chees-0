import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, relative } from 'node:path';
import assert from 'node:assert/strict';
const dist=resolve('dist'), legacy=resolve('docs/blueprint/06_UI_CONCEPT.html');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url??'/', 'http://localhost').pathname;
  const target=path==='/legacy'?legacy:resolve(dist,'.'+(path==='/'?'/index.html':path));
  if(target!==legacy&&relative(dist,target).startsWith('..')){res.writeHead(403).end();return}
  const data=await readFile(target);res.writeHead(200,{'Content-Type':types[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(data);
 }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const address=server.address();
assert(address&&typeof address!=='string');
const base='http://127.0.0.1:'+address.port;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
const cases=[],errors=[];
try{
 for(const [width,height] of [[1366,900],[768,1024],[390,844],[360,800]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,locale:'ar'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);await page.locator('[data-square=e2]').waitFor();
  const sq=s=>page.locator('[data-square='+s+']');
  assert.equal(await page.locator('.square').count(),64);
  assert.equal(await page.locator('.piece').count(),32);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
  assert.equal(await page.locator('.square').first().getAttribute('data-square'),'a8');
  await sq('e2').click();assert((await sq('e4').getAttribute('class')).includes('target'));
  await sq('e4').click();assert(await sq('e4').locator('.piece').count()===1);
  assert((await page.getByTestId('turn').innerText()).includes('الأسود'));
  assert((await page.locator('.moves').innerText()).includes('e4'));
  await sq('e7').click();await sq('e5').click();
  assert((await page.getByTestId('turn').innerText()).includes('الأبيض'));
  await sq('g1').focus();await sq('g1').press('ArrowLeft');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-square')),'f1');
  await page.getByRole('button',{name:'اقلب الرقعة'}).click();assert.equal(await page.locator('.square').first().getAttribute('data-square'),'h1');
  await page.locator('#theme').selectOption('light');assert.equal(await page.locator('.app').getAttribute('data-theme'),'light');
  await page.locator('#theme').selectOption('contrast');assert.equal(await page.locator('.app').getAttribute('data-theme'),'contrast');
  await page.locator('#theme').selectOption('studio');
  await page.getByRole('button',{name:'اقلب الرقعة'}).click();
  if(width===1366||width===390)await page.screenshot({path:'evidence/p00/spike-'+width+'.png',fullPage:true});
  await page.getByRole('button',{name:'وضعية جديدة'}).click();
  assert.equal(await sq('e2').locator('.piece').count(),1);
  assert.equal(await page.locator('.moves').count(),0);
  cases.push({viewport:[width,height],scenario:'board legal moves, turn and SAN, 64 squares, keyboard, orientation, themes, reset, horizontal overflow',pass:true});
  await page.close();
 }
 const legacyPage=await browser.newPage({viewport:{width:390,height:844},locale:'ar'});
 legacyPage.on('pageerror',e=>errors.push(e.message));await legacyPage.goto(base+'/legacy');
 for(const screen of ['today','academy','match','review','progress']){
   await legacyPage.locator('[data-page='+screen+']').click();
   assert(await legacyPage.locator('#'+screen).isVisible());
   assert(await legacyPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'legacy overflow '+screen);
 }
 await legacyPage.locator('[data-page=academy]').click();
 await legacyPage.locator('[data-board=lesson] [data-square=f7]').click();
 assert((await legacyPage.locator('#lesson-feedback').innerText()).startsWith('صحيح'));
 await legacyPage.locator('[data-page=match]').click();
 await legacyPage.locator('[data-kind=match][data-step="-1"]').click();
 assert((await legacyPage.locator('#matchcount').innerText()).includes('4 / 5'));
 await legacyPage.locator('#theme').selectOption('contrast');
 assert.equal(await legacyPage.locator('body').getAttribute('data-theme'),'contrast');
 cases.push({viewport:[390,844],scenario:'previous static concept navigation, correct tutorial feedback, replay, theme',pass:true});await legacyPage.close();
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({scope:'Linux desktop headless Chromium with viewport emulation, not real mobile/device certification',browser:browser.version(),cases,pageErrors:errors},null,2));
}finally{await browser.close();server.close()}
