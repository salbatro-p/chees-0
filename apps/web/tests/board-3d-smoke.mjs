import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {chromium} from 'playwright';

const dist = resolve('dist-web');
const evidence = resolve(process.env.BOARD_3D_EVIDENCE_DIR ?? 'test-results/p10');
const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
  '.svg':'image/svg+xml', '.woff2':'font/woff2', '.glb':'model/gltf-binary'};
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const target = resolve(dist, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!target.startsWith(dist + sep)) return response.writeHead(403).end();
  try {
    const body = await readFile(target);
    response.writeHead(200, {'Content-Type': types[extname(target)] ?? 'application/octet-stream'}).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const results = {node:process.version, cases:[], viewports:[], pageErrors:[], timings:{}};
const assetPath = '/art/atelier-3d/';
const variant = 'عرض ثلاثي الأبعاد';
const square = (page, s) => page.locator('[data-square=' + s + ']');
const board = page => page.locator('.board');
const button = (page, name) => page.getByRole('button', {name, exact:true});

async function open(browser, {width = 1366, height = 900, touch = false, setup, offline = false, reducedMotion = 'reduce'} = {}) {
  const context = await browser.newContext({viewport:{width, height}, isMobile:touch, hasTouch:touch,
    deviceScaleFactor:touch ? 2 : 1, reducedMotion, serviceWorkers:offline ? 'allow' : 'block'});
  if (setup) await setup(context);
  const page = await context.newPage();
  const assets = [];
  page.on('pageerror', error => results.pageErrors.push(error.message));
  page.on('request', req => {if (req.url().includes(assetPath)) assets.push(req.url().split('/').at(-1))});
  await page.goto(origin);
  await square(page, 'e2').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return {context, page, assets};
}

async function select3d(page) {
  const start = performance.now();
  await button(page, variant).click();
  await page.locator('.board[data-renderer="3d"]').waitFor();
  return Math.round(performance.now() - start);
}

async function tapMove(page, from, to, tap = false) {
  const action = tap ? 'tap' : 'click';
  await square(page, from)[action]();
  await square(page, to)[action]();
  await page.getByText('محفوظ محلياً', {exact:true}).waitFor();
}

async function boardSnapshot(page) {
  return board(page).locator('button').evaluateAll(cells => cells.map(cell => {
    const {x,y,width,height} = cell.getBoundingClientRect();
    const hit = document.elementFromPoint(x+width/2, y+height/2)?.closest('[data-square]');
    return {square:cell.dataset.square, label:cell.getAttribute('aria-label'), hit:hit?.dataset.square};
  }));
}

async function gameEvents(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('checkmate-atelier-p01', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const tx = database.transaction('games', 'readonly');
      const read = tx.objectStore('games').get('active');
      tx.oncomplete = () => {database.close(); resolve(read.result)};
      tx.onerror = () => reject(tx.error);
    };
  }));
}

async function timedPromotion(page) {
  await button(page,'مباراة جديدة').click();
  await page.getByLabel('نظام الوقت', {exact:true}).selectOption('3+2');
  await page.getByLabel('FEN البداية', {exact:true}).fill('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  await button(page,'إنشاء المباراة').click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await button(page,'ابدأ / استأنف').click();
}

const cases = results.cases;
let browser;
try {
  await mkdir(evidence, {recursive:true});
  browser = await chromium.launch({headless:true,
    ...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE} : {}),
    args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  results.browser = browser.version();

  const {context, page, assets} = await open(browser);
  await page.screenshot({path:resolve(evidence, 'play-2d-1366.png'), fullPage:true});
  const flat = await boardSnapshot(page);
  assert.equal(flat.length, 64);
  assert.equal(assets.length, 0);
  results.timings.desktopEnableMs = await select3d(page);
  assert.deepEqual([...assets].sort(), ['b.glb','k.glb','n.glb','p.glb','q.glb','r.glb']);
  assert.deepEqual(await boardSnapshot(page), flat);
  assert(flat.every(({square, hit}) => square === hit), 'All 64 square centers hit their own button');
  const canvas = page.locator('.physical-pieces');
  assert.equal(await canvas.getAttribute('aria-hidden'), 'true');
  assert(await canvas.evaluate(el => !!el.getContext('webgl2')));
  await page.screenshot({path:resolve(evidence, 'play-3d-1366.png'), fullPage:true});
  cases.push('64 exact hit targets and identical accessible labels in 2D and actual WebGL2');

  await square(page, 'e2').focus();
  await page.keyboard.press('Enter');
  await button(page, variant).evaluate(el => el.click());
  await page.waitForFunction(() => document.querySelector('.board').dataset.renderer === '2d');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.square), 'e2');
  assert.equal(await square(page, 'e2').getAttribute('aria-pressed'), 'true');
  await button(page, variant).evaluate(el => el.click());
  await board(page).and(page.locator('[data-renderer="3d"]')).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.square), 'e2');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.locator('.moves .move').waitFor();
  assert.match(await square(page, 'e4').getAttribute('aria-label'), /بيدق الأبيض/);

  const flatReplay = await open(browser);
  await tapMove(flatReplay.page, 'e2','e4');
  for (const [from,to] of [['e7','e5'], ['g1','f3'], ['b8','c6'], ['f1','c4'], ['g8','f6'], ['e1','g1']]) {
    await tapMove(page,from,to);
    await tapMove(flatReplay.page,from,to);
  }
  assert.match(await square(page, 'f1').getAttribute('aria-label'), /رخ الأبيض/);
  assert.equal(await page.locator('.moves .move').count(), 7);
  await page.evaluate(() => window.scrollTo(0,0));
  await page.screenshot({path:resolve(evidence, 'castling-3d-1366.png'), fullPage:true});
  assert.deepEqual(await boardSnapshot(page), await boardSnapshot(flatReplay.page));
  const before = await gameEvents(page);
  await button(page,'اقلب الرقعة').click();
  const flipped = await boardSnapshot(page);
  assert.deepEqual(flipped.map(s => s.square), flat.map(s => s.square).reverse());
  assert(flipped.every(({square, hit}) => square === hit));
  await page.getByLabel('المظهر',{exact:true}).selectOption('contrast');
  await page.getByText('يستخدم وضع التباين العالي الرقعة الثنائية.',{exact:true}).waitFor();
  assert.equal(await board(page).getAttribute('data-renderer'), '2d');
  await page.getByLabel('المظهر',{exact:true}).selectOption('studio');
  await page.locator('.board[data-renderer="3d"]').waitFor();
  assert.deepEqual(await gameEvents(page), before);
  await page.reload();
  await page.locator('.board[data-renderer="3d"]').waitFor();
  assert.deepEqual(await gameEvents(page), before);
  await flatReplay.context.close();
  cases.push('Keyboard focus, selection, castling, orientation and persisted game record survive mode changes');

  await timedPromotion(page);
  await square(page,'a7').click();
  await square(page,'a8').click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  const clock = await page.getByTestId('clock-w').textContent();
  await canvas.evaluate(el => el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.getByText(/العرض الثلاثي الأبعاد غير متاح الآن/).waitFor();
  assert.equal(await board(page).getAttribute('data-renderer'), '2d');
  await page.waitForFunction(previous => document.querySelector('[data-testid=clock-w]').textContent !== previous, clock);
  assert.equal(await dialog.isVisible(), true);
  await button(dialog,'رخ').click();
  await dialog.waitFor({state:'hidden'});
  assert.match(await square(page,'a8').getAttribute('aria-label'), /رخ الأبيض/);
  cases.push('Actual WebGL context loss mid-promotion keeps the dialog, legal underpromotion and the running clock');
  await context.close();

  for (const [width,height] of [[360,800],[390,844],[768,1024],[1366,900],[1920,1080]]) {
    const touch = width < 800;
    const mobile = await open(browser,{width,height,touch});
    const readyMs = await select3d(mobile.page);
    await button(mobile.page,'اقلب الرقعة').click();
    assert(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const canvasBox = await mobile.page.locator('canvas').boundingBox();
    const boardBox = await board(mobile.page).boundingBox();
    assert(Math.abs(canvasBox.width-boardBox.width) < 1 && Math.abs(canvasBox.height-boardBox.height) < 1);
    const backing = await mobile.page.locator('canvas').evaluate(el => [el.width, el.height]);
    assert(backing.every(size => size <= 960 && size <= Math.ceil(canvasBox.width * 1.5)));
    if (touch) assert(backing[0] > canvasBox.width);
    if (touch) await tapMove(mobile.page, 'd2', 'd4', true);
    results.viewports.push({width,height,touch,readyMs,backing});
    if (width === 390) await mobile.page.screenshot({path:resolve(evidence,'play-3d-390.png'), fullPage:true});
    await mobile.context.close();
  }
  cases.push('Five viewport widths, no horizontal overflow, and actual emulated touch taps on the flipped board');

  let releaseModel;
  const canLoad = new Promise(resolve => {releaseModel = resolve;});
  const slow = await open(browser, {setup: ctx => ctx.route('**' + assetPath + 'k.glb', async route => {
    await canLoad;
    await route.continue();
  })});
  await button(slow.page, variant).click();
  await slow.page.getByText('جارٍ تجهيز العرض الثلاثي الأبعاد…',{exact:true}).waitFor();
  await tapMove(slow.page,'e2','e4');
  assert.equal(await board(slow.page).getAttribute('data-renderer'),'2d');
  releaseModel();
  await slow.page.locator('.board[data-renderer="3d"]').waitFor();
  assert.match(await square(slow.page,'e4').getAttribute('aria-label'), /بيدق الأبيض/);
  await slow.context.close();
  cases.push('Delayed 3D data keeps the 2D board playable and renders the latest committed position');

  const motion = await open(browser, {reducedMotion:'no-preference', setup: ctx => ctx.addInitScript(() => {
    window.glFrames = 0;
    const clear = WebGL2RenderingContext.prototype.clear;
    WebGL2RenderingContext.prototype.clear = function (...args) {
      window.glFrames++;
      return clear.call(this, ...args);
    };
  })});
  await select3d(motion.page);
  const renderedFrames = () => motion.page.evaluate(() => window.glFrames);
  const waitFrames = (count = 16) => motion.page.evaluate(count => new Promise(resolve => {
    function next() {
      if (--count <= 0) resolve();
      else requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  }), count);
  await waitFrames();
  const idleFrames = await renderedFrames();
  await waitFrames();
  assert.equal(await renderedFrames(), idleFrames, 'An idle board does not continuously render');
  await tapMove(motion.page,'e2','e4');
  await waitFrames();
  const movingFrames = await renderedFrames() - idleFrames;
  assert(movingFrames >= 2, 'A legal move renders multiple animation frames');
  await motion.page.emulateMedia({reducedMotion:'reduce'});
  await waitFrames();
  const reducedBefore = await renderedFrames();
  await tapMove(motion.page,'e7','e5');
  await waitFrames();
  const reducedFrames = await renderedFrames() - reducedBefore;
  assert.equal(reducedFrames, 1, 'Reduced motion draws the resulting position once');
  results.timings.renderFrames = {idle:0, animatedMove:movingFrames, reducedMotionMove:reducedFrames};
  await motion.context.close();
  cases.push('3D draws on demand, animates a committed move and respects system reduced motion');

  const failures = [
    ['limited resources', ctx => ctx.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', {value:2}))],
    ['no WebGL2', ctx => ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : original.call(this, type, ...args);
      };
    })],
    ['missing model', ctx => ctx.route('**' + assetPath + 'n.glb', route => route.abort())],
  ];
  for (const [name, setup] of failures) {
    const trial = await open(browser,{setup});
    await button(trial.page, variant).click();
    await trial.page.getByText(/العرض الثلاثي الأبعاد غير متاح الآن/).waitFor();
    assert.equal(await board(trial.page).getAttribute('data-renderer'), '2d');
    if (name !== 'missing model') assert.equal(trial.assets.length, 0);
    await tapMove(trial.page,'e2','e4');
    assert.match(await square(trial.page,'e4').getAttribute('aria-label'), /بيدق الأبيض/);
    await trial.context.close();
    cases.push('Playable 2D fallback with ' + name);
  }

  const offline = await open(browser,{offline:true});
  await select3d(offline.page);
  await offline.page.evaluate(() => navigator.serviceWorker.ready);
  await offline.page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await offline.context.setOffline(true);
  await offline.page.reload();
  await offline.page.locator('.board[data-renderer="3d"]').waitFor();
  await tapMove(offline.page,'e2','e4');
  await offline.context.close();
  cases.push('Production service worker reloads renderer and original models offline');

  assert.deepEqual(results.pageErrors,[]);
  console.log(JSON.stringify(results,null,2));
  await writeFile(resolve(evidence,'browser-results.json'), JSON.stringify(results,null,2)+'\n');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
