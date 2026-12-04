// Builds extension/sample/items.json: the model's answer for the sample page in every target
// language, so the welcome page can show a translation in the reader's language before they
// have a key. Uses DeepSeek with the key from DEEPSEEK_API_KEY (never written or printed).
//   node tools/make_sample_items.mjs [check dir] [language...]  -> also writes one PNG per language to check
//   node tools/make_sample_items.mjs <check dir> --render       -> no model calls: shows the saved answers
//                                                                  the way a user without a key sees them
import { createRequire } from 'module';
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
const OUT = process.env.BT_ITEMS_OUT || path.join(EXT, 'sample/items.json');
const shots = process.argv[2];
if (shots) fs.mkdirSync(shots, { recursive: true });
const RENDER = process.argv.includes('--render');
if (!RENDER && !process.env.DEEPSEEK_API_KEY) { console.log('DEEPSEEK_API_KEY is not set'); process.exit(1); }

const LANGS = ['English', '简体中文', '繁體中文', '한국어', 'Español', 'Português', 'Bahasa Indonesia', 'Tiếng Việt', 'ไทย',
  'Français', 'Deutsch', 'Italiano', 'Русский', 'Polski', 'Türkçe', 'العربية', 'Bahasa Melayu', 'Filipino'];
const only = process.argv.slice(3).filter((a) => !a.startsWith('--'));
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-profile-'));
const ctx = await chromium.launchPersistentContext(profile, {
  executablePath: EXE, headless: false, viewport: { width: 1280, height: 900 },
  args: ['--headless=new', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
await ctx.route('https://api.deepseek.com/**', async (route) => {
  const headers = { ...route.request().headers(), authorization: 'Bearer ' + process.env.DEEPSEEK_API_KEY };
  return route.fulfill({ response: await route.fetch({ headers }) });
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent('serviceworker');
const id = new URL(sw.url()).host;
const page = await ctx.newPage();
await page.goto(`chrome-extension://${id}/welcome.html`);
await page.waitForLoadState('load');

// Page scripts run in an isolated world here, so the page is driven through its own button and the
// model's answer is read from the service worker, where translate() is wrapped to keep a copy.
if (RENDER) {
  for (const [i, target] of LANGS.entries()) {
    await sw.evaluate((target) => chrome.storage.local.set({ provider: 'deepseek', dsKey: '', target }), target);
    await page.reload(); await page.waitForLoadState('load');
    await page.click('#run');
    await page.waitForSelector('#viewer canvas', { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 1300));
    await page.locator('#viewer canvas').screenshot({ path: path.join(shots, `render_${String(i).padStart(2, '0')}.png`) });
  }
  console.log('rendered', LANGS.length);
  await ctx.close(); fs.rmSync(profile, { recursive: true, force: true }); process.exit(0);
}
await sw.evaluate(() => { const orig = self.translate; self.translate = async (m) => (self.__last = await orig(m)); });
for (const target of LANGS) {
  if (only.length && !only.includes(target)) continue;
  let items = null;
  for (let tries = 0; tries < 3 && !items; tries++) {
    await sw.evaluate((target) => { self.__last = null; return chrome.storage.local.set({ provider: 'deepseek', dsKey: 'sk-placeholder', target }); }, target);
    await page.reload(); await page.waitForLoadState('load');
    await page.click('#run');
    await page.waitForSelector('#viewer canvas', { timeout: 90000 }).catch(() => {});
    const got = await sw.evaluate(() => self.__last);
    if (got && got.length >= 5) items = got;
    else console.log(target, 'retry', JSON.stringify(got || null).slice(0, 80), (await page.textContent('#runNote').catch(() => '')) || '');
  }
  if (!items) { console.log(target, 'FAILED'); continue; }
  out[target] = items;
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(target, items.length, 'lines');
  if (shots && await page.locator('#viewer canvas').count()) await page.locator('#viewer canvas').screenshot({ path: path.join(shots, `sample_${String(LANGS.indexOf(target)).padStart(2, '0')}.png`) });
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes');
await ctx.close();
fs.rmSync(profile, { recursive: true, force: true });
