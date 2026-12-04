// First-run page: see a translation without a key, get a free Gemini key in two minutes, then go.
// The sample page is original art bundled with the extension. With a key it is translated live by
// the same engine the extension uses on web pages; without one it shows a result made earlier.
const t = (key, ...args) => chrome.i18n.getMessage(key, args.map(String)) || key;
const $ = (id) => document.getElementById(id);
const ui = chrome.i18n.getUILanguage().toLowerCase();

for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
for (const el of document.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
document.title = t('wTitle');
document.documentElement.lang = ui;

// Target languages offered in the box (any language the model knows still works if typed).
const LANGS = ['English', '简体中文', '繁體中文', '한국어', 'Español', 'Português', 'Bahasa Indonesia', 'Tiếng Việt', 'ไทย',
  'Français', 'Deutsch', 'Italiano', 'Русский', 'Polski', 'Türkçe', 'العربية', 'Bahasa Melayu', 'Filipino'];
$('langs').replaceChildren(...LANGS.map((v) => Object.assign(document.createElement('option'), { value: v })));

const KEY_FIELD = { deepseek: 'dsKey', gemini: 'gmKey' };
const cfg = () => chrome.runtime.sendMessage({ type: 'config' });

async function hasKey() {
  const c = await cfg();
  if (c.provider === 'custom') return !!(c.cuBase && c.cuModel);
  return !!c[KEY_FIELD[c.provider]];
}

async function refresh() {
  const c = await cfg();
  $('target').value = c.target;
  const ready = await hasKey();
  document.body.classList.toggle('done', ready);
  $('runNote').textContent = ready ? t('w1Live') : t('w1Sample');
  if (ready) {
    const name = c.provider === 'custom' ? t('optProviderCu') : c.provider === 'gemini' ? 'Gemini' : 'DeepSeek';
    $('keyOut').className = 'hint ok';
    $('keyOut').textContent = t('w2Ready', name);
  }
}

// The command's shortcut may have been changed by the user, so show the real one.
chrome.commands.getAll().then((cmds) => {
  const c = cmds.find((x) => x.name === 'translate-view');
  if (c && c.shortcut) $('kbd').textContent = c.shortcut;
  else $('kbd').hidden = true;
});

// ---- Step 1: translate the sample page ----
let shown = false, running = false;

function reset() {
  $('after').hidden = true;
  $('badge').hidden = true;
  document.querySelector('#viewer canvas')?.remove();
  shown = false;
}

function scan() {
  const s = $('scan');
  s.hidden = false; s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
  return new Promise((ok) => setTimeout(() => { s.hidden = true; ok(); }, 1100));
}

function loadImage(src) {
  return new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
}

// Same steps as content.js on a web page, with the sample image as the "screenshot".
async function live() {
  const img = await loadImage('sample/page.webp');
  const shot = document.createElement('canvas');
  shot.width = img.naturalWidth; shot.height = img.naturalHeight;
  shot.getContext('2d').drawImage(img, 0, 0);
  const data = shot.getContext('2d').getImageData(0, 0, shot.width, shot.height).data;
  const rect = { x: 0, y: 0, w: shot.width, h: shot.height };
  const blocks = BubbleTranslate.textBlocks(data, shot.width, rect, 1);
  const bubbles = BubbleTranslate.detect(data, shot.width, rect, 1).filter((b) => blocks.some((q) => {
    const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2;
    return cx > b.x0 && cx < b.x1 && cy > b.y0 && cy < b.y1;
  }));
  const c = document.createElement('canvas');
  c.width = shot.width; c.height = shot.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(shot, 0, 0);
  const image = c.toDataURL('image/jpeg', 0.9);
  let marked;
  if (bubbles.length) { BubbleTranslate.markBubbles(ctx, bubbles, rect, 1); marked = c.toDataURL('image/jpeg', 0.9); }
  const t0 = Date.now();
  const [res] = await Promise.all([
    chrome.runtime.sendMessage({ type: 'translate', image, marked, title: 'Bubble Translate sample' }),
    scan(),
  ]);
  if (res.error) throw new Error(res.error);
  const painted = BubbleTranslate.render(shot, [{ rect, bubbles, blocks, items: res.items }], { k: 1 });
  $('viewer').appendChild(painted);
  chrome.runtime.sendMessage({ type: 'ranOk' });
  return { n: res.items.length, s: ((Date.now() - t0) / 1000).toFixed(1) };
}

async function sample() {
  const zh = ui.startsWith('zh');
  const after = $('after');
  after.src = zh ? 'sample/page_zh.webp' : 'sample/page_en.webp';
  await after.decode().catch(() => {});
  after.style.clipPath = 'inset(0 0 100% 0)';
  after.hidden = false;
  void after.offsetWidth;
  after.style.clipPath = 'inset(0 0 0 0)';
  await scan();
  $('badge').textContent = t('w1BadgeSample');
  $('badge').hidden = false;
}

async function run() {
  if (running) return;
  if (shown) { reset(); return; } // second press restores the original, like on a web page
  running = true;
  $('run').disabled = true;
  try {
    if (await hasKey()) {
      $('runNote').textContent = t('toastWorking', 1);
      const r = await live();
      $('badge').textContent = t('w1BadgeLive', r.n, r.s);
      $('badge').hidden = false;
      $('runNote').textContent = t('w1LiveDone');
    } else {
      await sample();
      $('runNote').textContent = t('w1SampleDone');
    }
    shown = true;
  } catch (e) {
    $('runNote').textContent = t('toastError', e.message || e);
  } finally {
    running = false;
    $('run').disabled = false;
  }
}

$('run').addEventListener('click', run);
// The shortcut is taken by Chrome before this page sees it; the background forwards it here.
chrome.runtime.onMessage.addListener((msg) => { if (msg.type === 'welcomeRun') run(); });

// ---- Step 2: paste a key ----
// Gemini keys start with "AIza", DeepSeek keys with "sk-". Anything else: send them to the full options.
function guess(key) {
  if (/^AIza[\w-]{20,}$/.test(key)) return 'gemini';
  if (/^sk-[\w-]{10,}$/.test(key)) return 'deepseek';
  return null;
}

$('saveKey').addEventListener('click', async () => {
  const key = $('key').value.trim();
  const out = $('keyOut');
  out.className = 'hint';
  if (!key) { out.textContent = t('optNeedKey'); return; }
  const provider = guess(key);
  if (!provider) { out.className = 'hint err'; out.textContent = t('w2Unknown'); return; }
  out.textContent = t('optConnecting');
  $('saveKey').disabled = true;
  try {
    const r = await chrome.runtime.sendMessage({ type: 'listModels', provider, key });
    if (r.error) { out.className = 'hint err'; out.textContent = t('optFailed', r.error); return; }
    await chrome.storage.local.set({ provider, [KEY_FIELD[provider]]: key, target: $('target').value.trim() || (await cfg()).target });
    $('key').value = '';
    reset();
    await refresh();
    $('runNote').textContent = t('w2TryNow');
    document.querySelector('.try').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } finally {
    $('saveKey').disabled = false;
  }
});
$('key').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('saveKey').click(); });
$('target').addEventListener('change', () => {
  const v = $('target').value.trim();
  if (v) chrome.storage.local.set({ target: v });
});

// ---- Step 3 ----
$('shortcuts').addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });

refresh();
