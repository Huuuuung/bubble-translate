// End-to-end check of the unpacked extension in a real Chromium:
//   node tools/qa_ext.mjs <screenshot dir> [--live]
// 1. the welcome page opens on install; sample result without a key; bad key messages
// 2. with --live: a DeepSeek key is used for real, but never stored: the extension is given a
//    placeholder key, and requests to api.deepseek.com are re-sent from this process with the key
//    from the DEEPSEEK_API_KEY environment variable (nothing is written to disk or printed).
// 3. on a normal web page: translate, error messages (faked 401/402/429), the one-time rating box.
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const extDir = path.join(os.homedir(), '.vscode/extensions');
const vs = fs.readdirSync(extDir).filter((d) => d.startsWith('danielsanmedium.dscodegpt-') && fs.existsSync(path.join(extDir, d, 'standalone/node_modules/patchright'))).sort().pop();
const require = createRequire(path.join(extDir, vs, 'standalone/') + 'x.js');
const { chromium } = require('patchright');
const EXE = path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe');

const here = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(here, '../extension');
const DEMO = path.resolve(here, '../demo');
const shots = process.argv[2] || path.join(os.tmpdir(), 'bt-qa');
const LIVE = process.argv.includes('--live');
const LOCALE = (process.argv.find((a) => a.startsWith('--lang=')) || '--lang=en').slice(7);
fs.mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (label, ok, detail = '') => { if (!ok) bad++; console.log((ok ? '  ok      ' : '  PROBLEM ') + label + (detail ? '  — ' + detail : '')); };

// A plain "manga reader" page on localhost with one of the repo's original demo pages.
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/page1.jpg')) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return fs.createReadStream(path.join(DEMO, 'page_1.jpg')).pipe(res); }
  // A long-strip reader: two pages one under the other, for auto mode.
  if (req.url.startsWith('/strip')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><title>Strip</title><body style="margin:0;background:#222"><img src="/page.jpg" style="display:block;width:560px;margin:0 auto"><img src="/page1.jpg" style="display:block;width:560px;margin:0 auto">');
  }
  if (req.url.startsWith('/page.jpg')) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return fs.createReadStream(path.join(DEMO, 'page_2.jpg')).pipe(res); }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>Reader</title><body style="margin:0;background:#222;display:grid;place-items:center;min-height:100vh"><img src="/page.jpg" style="height:96vh">');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const READER = `http://127.0.0.1:${server.address().port}/`;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-profile-'));
// Headless Chrome doesn't deliver extension shortcuts, and only a shortcut or icon click grants
// access to a page. So the test loads a copy that already has access to every page, and triggers
// it from code. The copy is deleted at the end; the real manifest is untouched.
const EXT_TEST = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-ext-'));
fs.cpSync(EXT, EXT_TEST, { recursive: true });
const mf = JSON.parse(fs.readFileSync(path.join(EXT_TEST, 'manifest.json'), 'utf8'));
mf.host_permissions = [...mf.host_permissions, '<all_urls>'];
fs.writeFileSync(path.join(EXT_TEST, 'manifest.json'), JSON.stringify(mf));
const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: EXE, headless: false, viewport: { width: 1280, height: 900 }, locale: LOCALE,
  args: ['--headless=new', `--disable-extensions-except=${EXT_TEST}`, `--load-extension=${EXT_TEST}`, `--lang=${LOCALE}`],
});
const errors = [];
ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));

// Re-send DeepSeek calls with the real key (only with --live), or fake an error status.
let fake = null;
await ctx.route('https://api.deepseek.com/**', async (route) => {
  if (fake) return route.fulfill({ status: fake.status, contentType: 'application/json', body: JSON.stringify(fake.body) });
  if (!LIVE || !process.env.DEEPSEEK_API_KEY) return route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":{"message":"Authentication Fails (no key in test)"}}' });
  const headers = { ...route.request().headers(), authorization: 'Bearer ' + process.env.DEEPSEEK_API_KEY };
  const r = await route.fetch({ headers });
  return route.fulfill({ response: r });
});

let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const id = new URL(sw.url()).host;
const WELCOME = `chrome-extension://${id}/welcome.html`;

console.log('1. welcome page');
let welcome = null;
for (let i = 0; i < 40 && !welcome; i++) { welcome = ctx.pages().find((p) => p.url().startsWith(WELCOME)); if (!welcome) await sleep(250); }
check('opens by itself on install', !!welcome);
if (!welcome) { welcome = await ctx.newPage(); await welcome.goto(WELCOME); }
await welcome.waitForLoadState('load');
await sleep(500);
const texts = await welcome.evaluate(() => [...document.querySelectorAll('[data-i18n]')].filter((e) => !e.textContent.trim()).map((e) => e.dataset.i18n));
check('every label has text', texts.length === 0, texts.join(', '));
await welcome.screenshot({ path: path.join(shots, `welcome_${LOCALE}.png`), fullPage: true });
const noScroll = await welcome.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
check('no sideways scroll at 1280', noScroll);

await welcome.setViewportSize({ width: 420, height: 900 });
await sleep(300);
check('no sideways scroll at 420', await welcome.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await welcome.screenshot({ path: path.join(shots, `welcome_narrow_${LOCALE}.png`), fullPage: true });
await welcome.emulateMedia({ colorScheme: 'dark' });
await welcome.screenshot({ path: path.join(shots, `welcome_dark_${LOCALE}.png`) });
await welcome.emulateMedia({ colorScheme: 'light' });
await welcome.setViewportSize({ width: 1280, height: 800 }); // the store's screenshot size
await welcome.evaluate(() => scrollTo(0, 0));
await welcome.click('#run');
await welcome.waitForFunction(() => !document.getElementById('badge').hidden, null, { timeout: 8000 }).catch(() => {});
await sleep(300);
check('sample result shows without a key', await welcome.evaluate(() => !!document.querySelector('#viewer canvas') && !document.getElementById('badge').hidden));
await welcome.screenshot({ path: path.join(shots, `welcome_sample_${LOCALE}.png`) });
await welcome.click('#run');
await sleep(300);
check('second press restores the original', await welcome.evaluate(() => !document.querySelector('#viewer canvas')));

await welcome.fill('#key', 'hello');
await welcome.click('#saveKey');
await sleep(300);
const unk = await welcome.textContent('#keyOut');
check('unknown key format is explained', /AIza/.test(unk), unk);

await welcome.fill('#key', 'sk-placeholder-not-a-real-key-000');
await welcome.click('#saveKey');
await welcome.waitForFunction(() => !/…|\.\.\./.test(document.getElementById('keyOut').textContent), null, { timeout: 30000 }).catch(() => {});
const kout = await welcome.textContent('#keyOut');
if (LIVE) check('placeholder key + real key from env: saved', /DeepSeek/.test(kout) && (await welcome.evaluate(() => document.body.classList.contains('done'))), kout);
else check('rejected key gets a plain message', /rejected|不接受/.test(kout) || (/\(401:/.test(kout) && kout.split('(401:')[0].trim().length > 10), kout);

if (LIVE) {
  await welcome.click('#run');
  await welcome.waitForSelector('#viewer canvas', { timeout: 60000 }).catch(() => {});
  const live = await welcome.evaluate(() => ({ canvas: !!document.querySelector('#viewer canvas'), badge: document.getElementById('badge').textContent, note: document.getElementById('runNote').textContent }));
  check('live translation of the sample', live.canvas, live.badge || live.note);
  await welcome.screenshot({ path: path.join(shots, `welcome_live_${LOCALE}.png`) });

  console.log('2. a normal web page');
  const reader = await ctx.newPage();
  await reader.goto(READER);
  await reader.waitForLoadState('load');
  await sleep(500);
  const trigger = () => sw.evaluate(async (url) => { const [tab] = await chrome.tabs.query({ url }); await trigger(tab); }, READER);
  await reader.bringToFront();
  for (let i = 1; i <= 5; i++) {
    await trigger();
    await reader.waitForFunction(() => document.documentElement.dataset.bubbleTranslateTiming, null, { timeout: 60000 }).catch(() => {});
    const timing = await reader.evaluate(() => document.documentElement.dataset.bubbleTranslateTiming || '');
    if (i === 1) { check('translates a page', !!timing, timing); await reader.screenshot({ path: path.join(shots, `reader_${LOCALE}.png`) }); }
    await reader.evaluate(() => delete document.documentElement.dataset.bubbleTranslateTiming);
    if (i < 5) { await trigger(); await sleep(1200); } // restore before the next run
  }
  await sleep(5800);
  const rate = await reader.$('[data-bubble-translate="rate"]');
  check('rating box after the 5th page', !!rate);
  if (rate) {
    await reader.screenshot({ path: path.join(shots, `rate_${LOCALE}.png`) });
    const opened = ctx.waitForEvent('page', { timeout: 10000 }).catch(() => null);
    await rate.$('button').then((b) => b.click());
    const store = await opened;
    if (store) await store.waitForURL(/chromewebstore/, { timeout: 10000 }).catch(() => {});
    check('rating button opens the store reviews', !!store && /chromewebstore\.google\.com\/detail\/.+\/reviews/.test(store.url()), store ? store.url() : 'no tab');
    check('rating box closes after the click', !(await reader.$('[data-bubble-translate="rate"]')));
    if (store) await store.close();
  }

  console.log('3. auto mode on a long strip');
  await sw.evaluate(() => chrome.storage.local.set({ auto: true }));
  const STRIP = READER + 'strip';
  const strip = await ctx.newPage();
  await strip.goto(STRIP);
  await strip.waitForLoadState('load');
  await strip.bringToFront();
  await sleep(500);
  const overlayOn = () => strip.evaluate(() => !!document.querySelector('[data-bubble-translate="overlay"]'));
  await sw.evaluate(async (url) => { const [tab] = await chrome.tabs.query({ url }); await trigger(tab); }, STRIP);
  await strip.waitForSelector('[data-bubble-translate="overlay"]', { timeout: 60000, state: 'attached' }).catch(() => {});
  const onToast = await strip.evaluate(() => document.querySelector('[data-bubble-translate="toast"]')?.textContent || '');
  check('auto: first screen translated, mode announced', (await overlayOn()) && /Auto|自动/.test(onToast), onToast);
  await strip.mouse.move(640, 450);
  await strip.mouse.wheel(0, 700);
  await sleep(300);
  check('auto: scrolling clears the old translation', !(await overlayOn()));
  await strip.waitForSelector('[data-bubble-translate="overlay"]', { timeout: 60000, state: 'attached' }).catch(() => {});
  const y = await strip.evaluate(() => scrollY);
  check('auto: the next screen is translated without a key press', (await overlayOn()) && y > 300, 'scrollY ' + y);
  await strip.screenshot({ path: path.join(shots, `auto_${LOCALE}.png`) });
  await strip.keyboard.press('Escape');
  await sleep(300);
  const offToast = await strip.evaluate(() => document.querySelector('[data-bubble-translate="toast"]')?.textContent || '');
  await strip.mouse.wheel(0, -500);
  await sleep(2500);
  check('auto: Esc stops it', !(await overlayOn()) && /stopped|停止/.test(offToast), offToast);
  await sw.evaluate(() => chrome.storage.local.set({ auto: false }));
  await strip.close();

  console.log('4. the same screen twice is answered from memory');
  await reader.bringToFront();
  if (await reader.evaluate(() => !!document.querySelector('[data-bubble-translate="overlay"]'))) { await trigger(); await sleep(1200); }
  let calls = 0;
  const count = (req) => { if (req.url().startsWith('https://api.deepseek.com/')) calls++; };
  ctx.on('request', count);
  for (let i = 0; i < 2; i++) {
    await reader.evaluate(() => delete document.documentElement.dataset.bubbleTranslateTiming);
    await trigger();
    await reader.waitForFunction(() => document.documentElement.dataset.bubbleTranslateTiming, null, { timeout: 60000 }).catch(() => {});
    await trigger(); await sleep(1200);
  }
  ctx.off('request', count);
  check('second run of the same screen costs nothing', calls === 0, calls + ' calls (page was already translated in part 2)');

  console.log('5. error messages');
  for (const [status, body, want] of [[402, { error: { message: 'Insufficient Balance' } }, /balance|余额/], [429, { error: { message: 'Rate limit reached' } }, /limiting|限流/]]) {
    fake = { status, body };
    await sw.evaluate(() => CACHE.clear()); // a remembered answer would hide the error
    await reader.bringToFront();
    if (await reader.evaluate(() => !!document.querySelector('[data-bubble-translate="overlay"]'))) { await trigger(); await sleep(1200); }
    await sleep(1200);
    await trigger();
    await reader.waitForFunction(() => { const t = document.querySelector('[data-bubble-translate="toast"]'); return t && /Error|出错|错误|\(4/.test(t.textContent); }, null, { timeout: 20000 }).catch(() => {});
    const toast = await reader.evaluate(() => document.querySelector('[data-bubble-translate="toast"]')?.textContent || '');
    check(`${status} gives a plain message`, want.test(toast), toast);
  }
  fake = null;
}

check('no script errors', errors.length === 0, errors.join(' | '));
await ctx.close();
server.close();
fs.rmSync(profile, { recursive: true, force: true });
fs.rmSync(EXT_TEST, { recursive: true, force: true });
console.log(bad ? `${bad} PROBLEM(S)` : 'ALL OK');
process.exit(bad ? 1 : 0);
