// Takes the screenshot and calls the model. The page side (content.js + render.js) does the rest.
const t = (key, ...args) => chrome.i18n.getMessage(key, args.map(String)) || key;
// Translate into the browser's language by default.
function defaultTarget() {
  const l = chrome.i18n.getUILanguage().toLowerCase();
  const map = [['zh-tw', '繁體中文'], ['zh-hk', '繁體中文'], ['zh', '简体中文'], ['ko', '한국어'], ['es', 'Español'], ['pt', 'Português'],
    ['id', 'Bahasa Indonesia'], ['ms', 'Bahasa Melayu'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['fr', 'Français'], ['de', 'Deutsch'],
    ['it', 'Italiano'], ['ru', 'Русский'], ['pl', 'Polski'], ['tr', 'Türkçe'], ['ar', 'العربية'], ['fil', 'Filipino'], ['tl', 'Filipino']];
  const hit = map.find(([k]) => l === k || l.startsWith(k + '-') || l.startsWith(k + '_'));
  return hit ? hit[1] : 'English';
}
const WELCOME = chrome.runtime.getURL('welcome.html');
const STORE_REVIEWS = 'https://chromewebstore.google.com/detail/fkmocdjmcokodbafkipdeokeammbbjnc/reviews';
const DEFAULTS = {
  provider: 'deepseek',
  dsKey: '', dsModel: 'deepseek-flash',
  gmKey: '', gmModel: 'gemini-flash-latest',
  cuBase: '', cuKey: '', cuModel: '',
  target: defaultTarget(),
  thinking: false,
  auto: false,
};
const cfg = async () => ({ ...DEFAULTS, ...(await chrome.storage.local.get(null)) });

// again: auto mode asking for the next screen after the reader scrolled or turned the page.
async function trigger(tab, again = false) {
  const t0 = Date.now();
  if (!tab || !tab.id) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  // Our own welcome page can't take content scripts; it translates its sample page itself.
  if (tab.url && tab.url.startsWith(WELCOME)) { chrome.runtime.sendMessage({ type: 'welcomeRun' }).catch(() => {}); return; }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['render.js', 'content.js'] });
  } catch (e) {
    console.warn('cannot run on this page', e);
    return;
  }
  const state = await chrome.tabs.sendMessage(tab.id, { type: 'state' });
  if (again) {
    // Only the tab the reader is looking at: the screenshot is of whatever tab is in front.
    const [front] = await chrome.tabs.query({ active: true, windowId: tab.windowId });
    if (!state || !state.following || state.active || state.busy || !front || front.id !== tab.id) return;
  } else if (state && (state.active || state.busy || state.following)) {
    await chrome.tabs.sendMessage(tab.id, { type: 'clear' });
    return;
  }
  const c = await cfg();
  const ready = c.provider === 'custom' ? c.cuBase && c.cuModel && (await hasHost(c.cuBase))
    : c.provider === 'gemini' ? c.gmKey : c.dsKey;
  if (!ready) {
    chrome.tabs.sendMessage(tab.id, { type: 'toast', text: t(c.provider === 'custom' ? 'toastNoCustom' : 'toastNoKey'), error: true });
    if (c.provider === 'custom') chrome.runtime.openOptionsPage();
    else openWelcome();
    return;
  }
  // Chrome allows about two screenshots a second; a quick double press would hit that, so wait and retry once.
  let shot;
  try { shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' }); }
  catch (e) {
    if (!/MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND/.test(String(e && e.message))) throw e;
    await new Promise((r) => setTimeout(r, 700));
    shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  }
  chrome.tabs.sendMessage(tab.id, { type: 'run', shot, t0, auto: !!c.auto });
}

chrome.commands.onCommand.addListener((cmd, tab) => { if (cmd === 'translate-view') trigger(tab); });

async function openWelcome() {
  const [open] = await chrome.tabs.query({ url: WELCOME });
  if (open) { chrome.tabs.update(open.id, { active: true }); chrome.windows.update(open.windowId, { focused: true }); }
  else chrome.tabs.create({ url: WELCOME });
}
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === 'install') openWelcome(); });

// After a few pages translated without trouble, ask once for a rating: ratings are how other
// readers find the extension in the store. Never asked again after that.
async function countSuccess() {
  const { okRuns = 0, askedRate = false } = await chrome.storage.local.get(['okRuns', 'askedRate']);
  const n = okRuns + 1;
  const ask = !askedRate && n >= 5;
  await chrome.storage.local.set({ okRuns: n, ...(ask ? { askedRate: true } : {}) });
  return ask;
}
chrome.action.onClicked.addListener((tab) => trigger(tab));

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === 'again' && _sender.tab) {
    trigger(_sender.tab, true).catch((e) => {
      chrome.tabs.sendMessage(_sender.tab.id, { type: 'clear' }).catch(() => {});
      chrome.tabs.sendMessage(_sender.tab.id, { type: 'toast', text: t('toastError', e.message || e), error: true }).catch(() => {});
    });
    return;
  }
  if (msg.type === 'translate') {
    cfg().then((c) => cached(c, msg).then(
      (items) => reply({ items, thinking: !!c.thinking }),
      (e) => reply({ error: friendly(e, c.provider) })));
    return true;
  }
  if (msg.type === 'config') { cfg().then(reply); return true; }
  if (msg.type === 'ranOk') { countSuccess().then((ask) => reply({ ask, url: STORE_REVIEWS })); return true; }
  if (msg.type === 'openReviews') { chrome.tabs.create({ url: STORE_REVIEWS }); return; }
  if (msg.type === 'listModels') {
    listModels(msg.provider, msg.key, msg.base).then((m) => reply({ models: m }), (e) => reply({ error: friendly(e, msg.provider) }));
    return true;
  }
});

// marked: a second image of the same page with detected balloons outlined in red and numbered.
// Models are poor at exact coordinates but good at reading a number, so the number decides placement.
function prompt(target, title, yFirst, marked) {
  const boxSpec = yFirst
    ? '"box_2d": [ymin, xmin, ymax, xmax]'
    : '"box": [x0, y0, x1, y1] (x0,y0 = top-left, x1,y1 = bottom-right)';
  const boxKey = yFirst ? '"box_2d":[...]' : '"box":[...]';
  const page = `one page of a Japanese manga${title ? ` (from the web page "${title}")` : ''}`;
  const find = 'Find every piece of dialogue and narration text: speech bubbles, caption boxes, and hand-written lines next to characters. Skip sound effects drawn as part of the art, tiny furigana, page numbers and website UI.';
  const tr = `"src": the original text, and "tr": a natural, spoken ${target} translation suited to manga dialogue. Keep names consistent and translate the meaning, not word by word.`;
  const order = 'Order the items the way a reader reads them: right to left, top to bottom.';
  if (marked) {
    return `Image 1 is ${page}. Image 2 is the same page with the speech balloons we detected outlined in red and numbered.
${find} Read the text from image 1, which is clean; use image 2 only to look up the numbers.
For each one give:
- "bubble": the red number of the outline that contains this text, or 0 if the text is not inside any numbered outline (some outlines are false detections with no text; just never use them);
- ${boxSpec} around the text, normalized to 0-1000 of the image;
- ${tr}
${order}
Reply with compact JSON only: {"items":[{"bubble":0,${boxKey},"src":"...","tr":"..."}]}`;
  }
  return `This is ${page}.
${find}
For each one give its bounding box as ${boxSpec}, with coordinates normalized to 0-1000 relative to this image. The box must enclose all of that text's characters.
Also give ${tr}
${order}
Reply with JSON only: {"items":[{${boxKey},"src":"...","tr":"..."}]}`;
}

function parseItems(text, yFirst) {
  const clean = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  const j = JSON.parse(clean);
  const arr = Array.isArray(j) ? j : j.items || [];
  return arr
    .map((it) => {
      let box = it.box;
      if (yFirst || (!box && it.box_2d)) {
        const [ymin, xmin, ymax, xmax] = it.box_2d || [];
        box = [xmin, ymin, xmax, ymax];
      }
      const okBox = Array.isArray(box) && box.length === 4 && box.every((v) => Number.isFinite(Number(v)));
      return { bubble: Number(it.bubble) || 0, box: okBox ? box : null, src: it.src || it.ja || '', tr: it.tr || it.zh || '' };
    })
    .filter((it) => it.tr && (it.bubble > 0 || it.box));
}

// Custom provider: any OpenAI-compatible server (OpenAI, OpenRouter, DashScope compatible-mode, Ollama, LM Studio...).
// The site was granted in Options with chrome.permissions.request; nothing else is reachable.
const hostPattern = (base) => { const u = new URL(base); return `${u.protocol}//${u.hostname}/*`; };
const hasHost = (base) => { try { return chrome.permissions.contains({ origins: [hostPattern(base)] }).catch(() => false); } catch { return false; } };
const cuHeaders = (key) => ({ 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) });
const cuName = (base) => { try { return new URL(base).host; } catch { return 'Custom'; } };
// Extras a server turned down with 400, so later pages skip the retry. Per base URL + model; reset when the worker restarts.
const cuRejected = new Map();

// Reasoning models may wrap the JSON in <think>...</think> or chat around it; keep only the JSON object.
function jsonOnly(text) {
  const s = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  return a >= 0 && b > a ? s.slice(a, b + 1) : s;
}

// OpenAI chat/completions with the images as image_url parts. response_format and DeepSeek's thinking
// switch are not accepted everywhere: try with them, and on a 400 (or 422) drop them one at a time.
async function chatCompletions(c, imgs, text) {
  const id = `${c.cuBase}|${c.cuModel}`;
  const skip = cuRejected.get(id) || new Set();
  const extras = [
    ['thinking', c.thinking ? null : { type: 'disabled' }],
    ['response_format', { type: 'json_object' }],
  ].filter(([k, v]) => v && !skip.has(k));
  const body = {
    model: c.cuModel,
    messages: [{ role: 'user', content: [
      ...imgs.map((u) => ({ type: 'image_url', image_url: { url: u } })),
      { type: 'text', text },
    ] }],
  };
  for (;;) {
    const b = { ...body, ...Object.fromEntries(extras) };
    const r = await fetch(`${c.cuBase}/chat/completions`, { method: 'POST', headers: cuHeaders(c.cuKey), body: JSON.stringify(b) });
    if ((r.status === 400 || r.status === 422) && extras.length) {
      skip.add(extras.shift()[0]);
      cuRejected.set(id, skip);
      continue;
    }
    if (!r.ok) throw new Error(`${cuName(c.cuBase)} ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    let content = j.choices?.[0]?.message?.content || '';
    if (Array.isArray(content)) content = content.map((p) => p.text || '').join('');
    return content;
  }
}

// The same screen asked for twice (auto mode after a click that didn't turn the page, or pressing
// the shortcut again) is answered from memory instead of paying the provider again. Kept only while
// the browser keeps this worker alive; nothing is written to disk.
const CACHE = new Map();
async function cached(c, msg) {
  const model = c.provider === 'gemini' ? c.gmModel : c.provider === 'custom' ? c.cuBase + c.cuModel : c.dsModel;
  const raw = new TextEncoder().encode([c.provider, model, c.target, msg.marked || '', msg.image].join('|'));
  const key = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', raw)), (b) => b.toString(16).padStart(2, '0')).join('');
  if (CACHE.has(key)) return CACHE.get(key);
  const items = await translate(msg);
  CACHE.set(key, items);
  if (CACHE.size > 40) CACHE.delete(CACHE.keys().next().value);
  return items;
}

async function translate({ image, marked, title }) {
  const c = await cfg();
  const imgs = marked ? [image, marked] : [image];
  if (c.provider === 'custom') {
    return parseItems(jsonOnly(await chatCompletions(c, imgs, prompt(c.target, title, false, !!marked))), false);
  }
  if (c.provider === 'gemini') {
    const parts = imgs.map((u) => ({ inline_data: { mime_type: 'image/jpeg', data: u.split(',')[1] } }));
    const body = (thinkingOff) => ({
      contents: [{ parts: [...parts, { text: prompt(c.target, title, true, !!marked) }] }],
      generationConfig: { responseMimeType: 'application/json', ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
    });
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.gmModel)}:generateContent`;
    const send = (b) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.gmKey }, body: JSON.stringify(b) });
    let r = await send(body(!c.thinking));
    if (r.status === 400 && !c.thinking) r = await send(body(false)); // model may not accept the thinking switch
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    return parseItems(text, true);
  }
  const body = {
    model: c.dsModel,
    messages: [{ role: 'user', content: [
      ...imgs.map((u) => ({ type: 'image_url', image_url: { url: u } })),
      { type: 'text', text: prompt(c.target, title, false, !!marked) },
    ] }],
    response_format: { type: 'json_object' },
    ...(c.thinking ? {} : { thinking: { type: 'disabled' } }),
  };
  const r = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${c.dsKey}` },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`DeepSeek ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return parseItems(j.choices?.[0]?.message?.content || '', false);
}

async function listModels(provider, key, base) {
  if (provider === 'custom') {
    const r = await fetch(`${base}/models`, { headers: cuHeaders(key) });
    if (!r.ok) throw new Error(`${cuName(base)} ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    const list = Array.isArray(j) ? j : j.data || j.models || [];
    // Only some servers say which models read images (OpenRouter: architecture.input_modalities).
    return list.map((m) => ({
      id: m.id || m.name,
      vision: [m.input_modalities, m.architecture?.input_modalities, m.modalities].some((x) => Array.isArray(x) && x.includes('image')),
    })).filter((m) => m.id);
  }
  if (provider === 'gemini') {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    return (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''));
  }
  const r = await fetch('https://api.deepseek.com/models', { headers: { Authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`DeepSeek ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return (j.data || []).map((m) => m.id + ((m.input_modalities || []).includes('image') ? t('optReadsImages') : t('optNoImages')));
}

// Turn the provider's raw error into one line a reader can act on; the raw text follows in brackets.
// Errors are thrown as "<Provider> <status>: <body>" above, or as a fetch TypeError when offline.
function friendly(e, provider) {
  const raw = String((e && e.message) || e);
  const m = raw.match(/^(.+?) (\d{3}): ([\s\S]*)$/);
  if (!m) {
    if (/Failed to fetch|NetworkError|ERR_/i.test(raw)) return t('errNetwork');
    if (/JSON|Unexpected token|Unexpected end/i.test(raw)) return t('errFormat');
    return raw;
  }
  const [, who, code, body] = m;
  const st = Number(code);
  const short = body.replace(/\s+/g, ' ').slice(0, 120);
  let key = null;
  if (st === 401 || st === 403 || /API key not valid|invalid api key|API_KEY_INVALID|Authentication Fails|incorrect api key/i.test(body)) key = 'errKey';
  else if (st === 402 || /Insufficient Balance|insufficient_quota|billing/i.test(body)) key = 'errBalance';
  else if (st === 429 || /RESOURCE_EXHAUSTED|rate limit|quota/i.test(body)) key = 'errRate';
  else if (st === 404 || /model.*not (found|exist)|does not exist|not supported for generateContent/i.test(body)) key = 'errModel';
  else if (st === 400 && /image|vision|multimodal|image_url/i.test(body)) key = 'errVision';
  else if (st >= 500) key = 'errServer';
  return key ? `${t(key, who)} (${st}: ${short})` : `${who} ${st}: ${short}`;
}
