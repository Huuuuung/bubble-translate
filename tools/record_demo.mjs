// Records a real run of the extension on a plain reader page (one of the repo's original demo pages):
//   node tools/record_demo.mjs <out dir> [--page=page_1] [--target=English] [--w=960 --h=1080]
// A keycap appears at the moment the shortcut is "pressed" so a silent GIF still makes sense.
// The DeepSeek key comes from the DEEPSEEK_API_KEY environment variable and is added to requests
// in this process only (the extension holds a placeholder), never written to disk or printed.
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

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('=');
const here = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(here, '../extension');
const DEMO = path.resolve(here, '../demo');
const out = path.resolve(process.argv[2] || 'demo-rec');
const PAGE = arg('page', 'page_1'), TARGET = arg('target', 'English');
const W = Number(arg('w', 960)), H = Number(arg('h', 1080));
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (!process.env.DEEPSEEK_API_KEY) throw new Error('DEEPSEEK_API_KEY not set');

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/page.jpg')) { res.writeHead(200, { 'content-type': 'image/jpeg' }); return fs.createReadStream(path.join(DEMO, PAGE + '.jpg')).pipe(res); }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><title>Chapter 1</title><body style="margin:0;background:#1c1c1f;display:grid;place-items:center;height:100vh;overflow:hidden">
<img src="/page.jpg" style="height:94vh;box-shadow:0 8px 40px #000a">
<div id="cap" style="position:fixed;left:50%;bottom:4vh;transform:translateX(-50%) scale(.9);opacity:0;transition:.25s;font:700 30px/1 system-ui,sans-serif;display:flex;gap:10px">
${['Alt', 'Shift', 'J'].map((k) => `<span style="background:#fff;color:#111;border-radius:10px;padding:14px 18px;box-shadow:0 5px 0 #999,0 10px 30px #000c">${k}</span>`).join('<span style="color:#fff;align-self:center">+</span>')}
</div>`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const READER = `http://127.0.0.1:${server.address().port}/`;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-rec-'));
const EXT_TEST = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-ext-'));
fs.cpSync(EXT, EXT_TEST, { recursive: true });
const mf = JSON.parse(fs.readFileSync(path.join(EXT_TEST, 'manifest.json'), 'utf8'));
mf.host_permissions = [...mf.host_permissions, '<all_urls>'];
fs.writeFileSync(path.join(EXT_TEST, 'manifest.json'), JSON.stringify(mf));

const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: EXE, headless: false, viewport: { width: W, height: H },
  recordVideo: { dir: out, size: { width: W, height: H } },
  args: ['--headless=new', `--disable-extensions-except=${EXT_TEST}`, `--load-extension=${EXT_TEST}`, '--lang=en'],
});
await ctx.route('https://api.deepseek.com/**', async (route) => {
  const headers = { ...route.request().headers(), authorization: 'Bearer ' + process.env.DEEPSEEK_API_KEY };
  return route.fulfill({ response: await route.fetch({ headers }) });
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
await sw.evaluate(async (target) => chrome.storage.local.set({ provider: 'deepseek', dsKey: 'sk-placeholder', target }), TARGET);
await sleep(1500);
for (const p of ctx.pages()) if (!p.url().startsWith('http://127.0.0.1')) await p.close().catch(() => {});

const page = await ctx.newPage();
await page.goto(READER);
await page.waitForLoadState('load');
const trigger = () => sw.evaluate(async (url) => { const [tab] = await chrome.tabs.query({ url }); await trigger(tab); }, READER);
const cap = (on) => page.evaluate((on) => { const c = document.getElementById('cap'); c.style.opacity = on ? 1 : 0; c.style.transform = `translateX(-50%) scale(${on ? 1 : 0.9})`; }, on);

const t0 = Date.now();
const marks = {};
await sleep(1800);
await cap(true); marks.press = Date.now() - t0;
await sleep(900);
await cap(false);
await sleep(250); // keycap fully gone before the screenshot is taken
await trigger();
await page.waitForFunction(() => document.documentElement.dataset.bubbleTranslateTiming, null, { timeout: 60000 });
marks.done = Date.now() - t0;
const timing = await page.evaluate(() => document.documentElement.dataset.bubbleTranslateTiming);
await sleep(3500);
await cap(true); marks.restore = Date.now() - t0;
await sleep(900);
await cap(false);
await sleep(250);
await trigger();
await sleep(1500);
marks.end = Date.now() - t0;
const video = page.video();
await ctx.close();
const src = await video.path();
const dst = path.join(out, `demo_${PAGE}_${TARGET.replace(/\W+/g, '')}.webm`);
fs.renameSync(src, dst);
fs.writeFileSync(dst.replace(/\.webm$/, '.json'), JSON.stringify({ timing, marks }, null, 2));
server.close();
fs.rmSync(profile, { recursive: true, force: true });
fs.rmSync(EXT_TEST, { recursive: true, force: true });
console.log(dst, timing, JSON.stringify(marks));
