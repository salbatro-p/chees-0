import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,relative,extname} from 'node:path';
import assert from 'node:assert/strict';
const dist=resolve('dist-web'),evidence=process.env.APPEARANCE_EVIDENCE_DIR||'evidence/p05',MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.woff2':'font/woff2','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url??'/','http://localhost').pathname,target=resolve(dist,'.'+(path==='/'?'/index.html':path));if(relative(dist,target).startsWith('..')){res.writeHead(403).end();return}res.writeHead(200,{'Content-Type':MIME[extname(target)]??'application/octet-stream','Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:await readFile(target))}catch{res.writeHead(404).end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
await mkdir(evidence,{recursive:true});const cases=[],matrix=[],contrast=[],errors=[],assets=[],soundRequests=[];
const button=(p,n)=>p.getByRole('button',{name:n,exact:true});
async function open(w=1366,h=900,touch=false,reducedMotion='no-preference'){const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,locale:'ar',reducedMotion}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/art/sound/'))soundRequests.push(r.url().split('/').at(-1))});p.on('response',r=>{if(r.url().includes('/art/')&&r.status()>=400)errors.push('asset '+r.status()+' '+r.url())});await p.goto(base);await p.locator('[data-square=e2]').waitFor();await p.evaluate(()=>document.fonts.ready);assert(await p.evaluate(()=>[...document.fonts].filter(f=>f.family==='AtelierArabic').every(f=>f.status==='loaded')&&[...document.fonts].filter(f=>f.family==='AtelierArabic').length===2));return {ctx,p}}
async function imageCheck(p){await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(()=>[...document.querySelectorAll('.board img.atlas-piece')].every(i=>i.complete&&i.naturalWidth===96));assert(await p.locator('.board img.atlas-piece').count()>0);assert(await p.evaluate(()=>[...document.querySelectorAll('.board img.atlas-piece')].every(i=>{const a=i.getBoundingClientRect(),b=i.closest('.square').getBoundingClientRect();return a.width<=b.width+.5&&a.height<=b.height+.5})))}
async function viewport(p,label){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+label)}
async function importPgn(p,pgn){await button(p,'استيراد PGN').click();await p.getByLabel('نص PGN').fill(pgn);await button(p,'استيراد واستبدال').click();await p.getByRole('dialog').waitFor({state:'hidden'})}
async function tap(p,u){await p.locator('[data-square='+u.slice(0,2)+']').click();await p.locator('[data-square='+u.slice(2,4)+']').click()}
const themes=['studio','light','tournament','contrast'];
try{
 for(const [w,h] of [[360,800],[390,844],[768,1024],[1366,900],[1920,1080]]){
  const {ctx,p}=await open(w,h,w<800);
  for(const theme of themes){
   await p.getByLabel('المظهر',{exact:true}).selectOption(theme);await p.locator('.app[data-theme='+theme+']').waitFor();await imageCheck(p);await viewport(p,w+' '+theme);assert.equal(await p.locator('.board img').count(),32);
   const metrics=await p.evaluate(()=>{const a=document.querySelector('.app'),s=getComputedStyle(a),hex=n=>s.getPropertyValue(n).trim(),lum=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');let v=h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return v[0]*.2126+v[1]*.7152+v[2]*.0722},ratio=(x,y)=>{const l=[lum(x),lum(y)].sort((a,b)=>b-a);return (l[0]+.05)/(l[1]+.05)};return {textSurface:ratio(hex('--text'),hex('--surface')),mutedRaised:ratio(hex('--muted'),hex('--raised')),primary:ratio(hex('--bg'),hex('--accent')),darkCoordinates:ratio(hex('--coord-dark'),hex('--dark')),lightCoordinates:ratio(hex('--coord-light'),hex('--light'))}});
   if(w===1366){contrast.push({theme,...metrics});for(const [k,v] of Object.entries(metrics))assert(v>=4.5,theme+' '+k+' '+v)}
   matrix.push({width:w,height:h,theme,route:'play',images:32,passed:true});
   if(w===1366&&theme==='studio')await p.screenshot({path:evidence+'/play-1366.png',fullPage:true});
   if(w===390&&theme==='studio')await p.screenshot({path:evidence+'/play-390.png',fullPage:true});
  }
  const theme=themes[(w===1366?0:w===390?1:w===360?3:2)];await p.getByLabel('المظهر',{exact:true}).selectOption(theme);
  await button(p,'الأكاديمية').click();await p.getByRole('heading',{name:'أكاديمية الشطرنج'}).waitFor();await viewport(p,w+' academy');matrix.push({width:w,theme,route:'academy',passed:true});
  await p.getByRole('button',{name:/تدريب المهارة/}).click();await p.getByTestId('learning-prompt').waitFor();await imageCheck(p);await viewport(p,w+' exercise');matrix.push({width:w,theme,route:'exercise',passed:true});
  if(w===390)await p.screenshot({path:evidence+'/exercise-390.png',fullPage:true});
  await button(p,'العودة للعب').click();await p.getByLabel('المظهر').waitFor();
  await importPgn(p,'[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1');await button(p,'مراجعة المباراة').click();await p.getByRole('heading',{name:'مراجعة المباراة'}).waitFor();await imageCheck(p);await viewport(p,w+' self');matrix.push({width:w,theme,route:'self-review',passed:true});
  await button(p,'لا أعرف، افتح التحليل').click();await p.locator('[data-ply="2"]').click();await p.getByText('النقلة سمحت برد يحقق مات فوراً',{exact:true}).waitFor();await viewport(p,w+' review');matrix.push({width:w,theme,route:'review',passed:true});
  if(w===1366)await p.screenshot({path:evidence+'/review-1366.png',fullPage:true});
  await button(p,'حفظ لحظة التعلم').click();await button(p,'محفوظ في دفتر الأخطاء').waitFor();
  await button(p,'دفتر الأخطاء (1)').click();await p.locator('.notebook-list button').first().click();await button(p,'استرجاع الوضعية').click();await imageCheck(p);await viewport(p,w+' notebook');matrix.push({width:w,theme,route:'notebook',passed:true});
  await ctx.close();
 }
 cases.push({case:'20 play theme/viewport combinations and 25 existing academy/exercise/self-review/review/notebook viewport combinations; all assets loaded; no horizontal overflow',pass:true});
 // Actual SVG raster QA at all draft export sizes; alpha bounds, all nonempty unique token silhouettes.
 const {ctx:galleryCtx,p:g}=await open(1366,900);
 const gallery=await g.evaluate(async themes=>{
  const rows=[];for(const theme of themes)for(const c of ['w','b'])for(const k of ['k','q','r','b','n','p']){
   const url='/art/pieces/'+theme+'-'+c+'-'+k+'.svg',img=new Image();img.src=url;await img.decode();
   for(const size of [32,64,128,256]){const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const c2=canvas.getContext('2d');c2.drawImage(img,0,0,size,size);const data=c2.getImageData(0,0,size,size).data;let minX=size,minY=size,maxX=-1,maxY=-1,opaque=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*size+x)*4+3]>16){opaque++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
    if(opaque<size*size*.12||minX===0||minY===0||maxX===size-1||maxY===size-1)throw Error('art bounds '+url+' '+size+' '+[minX,minY,maxX,maxY]);rows.push({theme,color:c,kind:k,size,bounds:[minX,minY,maxX,maxY],opaque});
   }
  }return rows;
 },themes);assets.push(...gallery);assert.equal(assets.length,192);
 // Contact sheet of actual SVG masters on both board colours (not an AI mock-up).
 await g.evaluate(themes=>{document.body.innerHTML='<main style="font:16px system-ui;background:#141f27;color:#f5f3e8;max-width:1250px;padding:24px;margin:auto"><h1>EMBER & IVORY — Piece masters</h1>'+themes.map(t=>'<section style="margin:12px 0"><h2 style="font-size:17px">'+t+'</h2><div style="display:flex;flex-wrap:wrap;gap:8px">'+['w','b'].flatMap(c=>['k','q','r','b','n','p'].map((k,i)=>'<div style="background:'+(i%2?'#688579':'#e8d9bf')+';border-radius:8px;width:82px;height:82px;display:grid;place-items:center"><img width="72" height="72" src="/art/pieces/'+t+'-'+c+'-'+k+'.svg"></div>')).join('')+'</div></section>').join('')+'</main>';},themes);await g.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth));await g.screenshot({path:evidence+'/piece-gallery.png',fullPage:true});await galleryCtx.close();
 cases.push({case:'48 source SVGs rendered to 32/64/128/256; 192 raster bounds and opacity checks',pass:true});
 const {ctx,p}=await open();
 assert.equal(soundRequests.length,0);await button(p,'الإعدادات').click();await p.getByRole('dialog').waitFor();await p.getByRole('button',{name:'تباين عالٍ',exact:true}).click();await p.getByLabel('تقليل الحركة دائماً').check();await p.getByLabel('مؤثرات صوتية اختيارية').check();await p.getByLabel('مستوى الصوت').fill('25');await button(p,'جرّب صوت النقلة').click();await p.waitForTimeout(250);await p.screenshot({path:evidence+'/settings-1366.png',fullPage:true});await button(p,'تم').click();
 await p.reload();await p.locator('.app[data-theme=contrast]').waitFor();await p.locator('[data-motion=off]').waitFor();await imageCheck(p);assert(soundRequests.includes('move.wav'));assert(soundRequests.includes('confirm.wav'));
 await button(p,'الإعدادات').click();assert(await p.getByLabel('مؤثرات صوتية اختيارية').isChecked());assert.equal(await p.getByLabel('مستوى الصوت').inputValue(),'25');await p.getByLabel('مؤثرات صوتية اختيارية').uncheck();await button(p,'تم').click();
 cases.push({case:'Settings appearance/sound/volume/motion durable reload; actual optional audio resource requests',pass:true});
 // Legal keyboard move and promotion cancellation; no pointer needed after starting fixture.
 await p.locator('[data-square=e2]').focus();await p.keyboard.press('Enter');await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await p.locator('.moves .move').waitFor();assert((await p.locator('[data-square=e4]').getAttribute('aria-label')).includes('بيدق'));
 await button(p,'مباراة جديدة').click();await p.getByLabel('FEN البداية').fill('7k/P7/8/8/8/8/8/7K w - - 0 1');await button(p,'إنشاء المباراة').click();await p.getByRole('dialog').waitFor({state:'hidden'});await p.locator('[data-square=a7]').focus();await p.keyboard.press('Enter');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor();await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'hidden'});assert((await p.locator('[data-square=a7]').getAttribute('aria-label')).includes('بيدق'));
 await p.locator('[data-square=a7]').focus();await p.keyboard.press('Enter');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor();await p.getByRole('dialog').getByRole('button',{name:'رخ',exact:true}).focus();await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor({state:'hidden'});assert((await p.locator('[data-square=a8]').getAttribute('aria-label')).includes('رخ'));
 cases.push({case:'Board roving keyboard focus, Escape cancels promotion without commit, keyboard underpromotion and useful square labels',pass:true});
 await ctx.close();
 const reduced=await open(1366,900,false,'reduce');await tap(reduced.p,'e2e4');await reduced.p.locator('.moves .move').waitFor();const anim=await reduced.p.locator('[data-square=e4] img').evaluate(i=>getComputedStyle(i).animationName);assert.equal(anim,'none');await reduced.ctx.close();cases.push({case:'System prefers-reduced-motion suppresses piece animation without affecting durable move',pass:true});
 const perf=await open();const raf=await perf.p.evaluate(()=>new Promise(resolve=>{const frames=[];let last=performance.now();function next(t){frames.push(t-last);last=t;if(frames.length<121)requestAnimationFrame(next);else resolve(frames.slice(1))}requestAnimationFrame(next)}));
 const input=await perf.p.evaluate(()=>{window.latencies=[];let start=0,moveCount=0;document.addEventListener('click',e=>{if(e.target.closest('[data-square]'))start=performance.now()},true);new MutationObserver(()=>{const n=document.querySelectorAll('.moves .move').length;if(n>moveCount){moveCount=n;const begin=start;requestAnimationFrame(()=>window.latencies.push(performance.now()-begin))}}).observe(document.querySelector('.moves'),{childList:true,subtree:true});return true});
 const moves=['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6','b5a4','g8f6','e1g1','f8e7','f1e1','b7b5'];
 for(const [i,u] of moves.entries()){await tap(perf.p,u);await perf.p.waitForFunction(n=>document.querySelectorAll('.moves .move').length===n,i+1)}
 await perf.p.waitForFunction(()=>window.latencies.length>=12);const latency=await perf.p.evaluate(()=>window.latencies);await perf.ctx.close();
 const p95=a=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*.95)-1];const benchmark={scope:'Headless Chromium local desktop, 120 idle RAF intervals and 12 legal input-to-animation-frame after durable move; not physical device or gameplay FPS certification',frames:raf,latencies:latency,p95FrameMs:p95(raf),p95InputMs:p95(latency)};
 assert.equal(errors.length,0);const report={scope:'Actual Chromium; viewport/touch emulation; automated colour and asset checks, not human silhouette testing or full accessibility certification',browser:browser.version(),cases,matrix,contrast,rasterChecks:assets.length,benchmark,pageErrors:errors};
 await writeFile(evidence+'/browser-appearance.json',JSON.stringify(report,null,2)+'\n');await writeFile(evidence+'/raster-validation.json',JSON.stringify({scope:'Actual canvas raster bounds on 48 vector assets at four resolutions',assets},null,2)+'\n');console.log(JSON.stringify({...report,matrix:matrix.length,benchmark:{...benchmark,frames:raf.length,latencies:latency.length}},null,2));
}finally{await browser.close();await new Promise(r=>server.close(r))}
