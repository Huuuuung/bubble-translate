"""Make the website's other language pages from the English one (docs/index.html).

  python tools/make_site_langs.py [code ...]     -> docs/<code>/index.html (es pt id ko vi by default)

Only the words change: the text of headings, paragraphs, table cells, questions, buttons, alt and
meta text is sent to DeepSeek as a numbered list (inline tags such as <kbd> and <a> kept as they are)
and put back in the same places. Every page then gets the full set of hreflang links and a language
row in the footer. The Chinese page (docs/zh/) is written by hand and only gets the links.
The key comes from DEEPSEEK_API_KEY (never printed or stored).
"""
import html, json, os, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'docs'
SITE = 'https://huuuuung.github.io/bubble-translate/'
STORE = 'https://chromewebstore.google.com/detail/fkmocdjmcokodbafkipdeokeammbbjnc'
# folder, hreflang, html lang, language name for the model, its own name for the menu
LANGS = {
    'es': ('es', 'es', 'Spanish (neutral Latin American)', 'Español'),
    'pt': ('pt-BR', 'pt-BR', 'Brazilian Portuguese', 'Português'),
    'id': ('id', 'id', 'Indonesian', 'Bahasa Indonesia'),
    'ko': ('ko', 'ko', 'Korean', '한국어'),
    'vi': ('vi', 'vi', 'Vietnamese', 'Tiếng Việt'),
}
# Lines a native speaker would put differently than the model did (English source -> wording).
OVERRIDE = {
    'ko': {'Read raw manga in your language, right inside the bubbles': '원서 만화를 말풍선 안에서 바로 한국어로 읽으세요'},
}
MENU = [('', 'en', 'English'), ('zh/', 'zh-CN', '中文')] + [(f'{k}/', v[0], v[3]) for k, v in LANGS.items()]

RULES = """You translate the website of "Bubble Translate", a free open-source Chrome extension that translates manga pages inside their speech bubbles, into {lang}.
- Readers are manga fans who read raws and search the web in {lang}. Use the words they use (for example how {lang} speakers say "raw manga", "manga translator", "speech bubble").
- Plain and friendly, like the English. No added claims, no exclamation marks.
- Each item may contain HTML tags such as <kbd>, <a href="...">, <strong>. Keep every tag and attribute exactly as it is, in the right place in the sentence; translate only the words.
- Keep exactly: Alt, Shift, J, Bubble Translate, Chrome, Edge, Google Gemini, Gemini, DeepSeek, OpenAI, OpenRouter, Qwen, Ollama, LM Studio, GitHub, MIT, canvas, API, $0.001.
- "key" means an API key; say it the way {lang} users of AI tools do.
You get JSON {{"items": [...]}}. Reply with JSON {{"items": [...]}}: the same number of items, in the same order."""


def ask(lang, items):
    body = {'model': 'deepseek-flash', 'temperature': 0.2, 'thinking': {'type': 'disabled'}, 'response_format': {'type': 'json_object'},
            'messages': [{'role': 'system', 'content': RULES.format(lang=lang)},
                         {'role': 'user', 'content': json.dumps({'items': items}, ensure_ascii=False)}]}
    req = urllib.request.Request('https://api.deepseek.com/chat/completions', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ['DEEPSEEK_API_KEY']})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(json.loads(r.read())['choices'][0]['message']['content'])['items']


# Places that hold words: (regex, group with the words). Order doesn't matter; spans are collected.
TEXT = [
    r'<title>(.*?)</title>',
    r'<meta name="description" content="(.*?)">',
    r'<meta property="og:title" content="(.*?)">',
    r'<meta property="og:description" content="(.*?)">',
    r'\balt="([^"]+)"',
    r'\baria-label="([^"]+)"',
    r'<(?:h1|h2|h3|summary|th|td)\b[^>]*>(.*?)</(?:h1|h2|h3|summary|th|td)>',
    r'<p\b[^>]*>(.*?)</p>',
    r'<a class="(?:btn[^"]*|hide-sm)" href="[^"]*">(.*?)</a>',
    r'<footer>\s*(.*?)\s*·\s*<a',
    r'PRIVACY\.md">(Privacy)</a>',
    r'·\s*(MIT license)\s*(?:<p class="langs">|</footer>)',
]


def spans(page):
    found = []
    for rx in TEXT:
        for m in re.finditer(rx, page, re.S):
            s, e = m.span(1)
            words = m.group(1)
            if re.search(r'[A-Za-z]{2}', re.sub(r'<[^>]+>', '', words)) and not any(s < e2 and s2 < e for s2, e2 in found):
                found.append((s, e))
    return sorted(found)


def tags(s):
    return sorted(re.findall(r'<[^>]+>', s))


def links(prefix, current):
    """hreflang alternates for <head>, and the language row for the footer."""
    head = ''.join(f'<link rel="alternate" hreflang="{hl}" href="{SITE}{path}">\n' for path, hl, _ in MENU)
    head += f'<link rel="alternate" hreflang="x-default" href="{SITE}">\n'
    row = ' · '.join(f'<strong>{name}</strong>' if path == current else f'<a href="{prefix}{path}">{name}</a>' for path, _, name in MENU)
    return head, f'<p class="langs">{row}</p>'


def add_links(page, prefix, current):
    head, row = links(prefix, current)
    page = re.sub(r'(<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n)+', '', page)
    page = page.replace('<link rel="icon"', head + '<link rel="icon"', 1)
    page = re.sub(r'\n?<p class="langs">.*?</p>', '', page)
    return page.replace('\n  </footer>', '\n  ' + row + '\n  </footer>', 1)


def make(code):
    hl, lang_attr, lang, own = LANGS[code]
    en = (ROOT / 'index.html').read_text(encoding='utf-8')
    sp = spans(en)
    items = [html.unescape(en[s:e]) if '<' not in en[s:e] else en[s:e] for s, e in sp]
    for attempt in range(3):
        out = ask(lang, items)
        bad = [i for i, (a, b) in enumerate(zip(items, out)) if tags(a) != tags(b)]
        if len(out) == len(items) and not bad:
            break
        print(code, 'retry', attempt + 1, 'count', len(out), len(items), 'tag mismatch', bad[:5])
    else:
        print(code, 'FAILED'); return
    out = [OVERRIDE.get(code, {}).get(src, tr) for src, tr in zip(items, out)]
    page = en
    for (s, e), src, tr in reversed(list(zip(sp, items, out))):
        if '<' not in src:
            tr = html.escape(tr, quote=True)
        page = page[:s] + tr + page[e:]
    # paths one folder down; this page's own address, language and store page
    page = page.replace('<html lang="en">', f'<html lang="{lang_attr}">', 1)
    page = re.sub(r'(href|src|poster)="assets/', r'\1="../assets/', page)
    page = page.replace(f'<link rel="canonical" href="{SITE}">', f'<link rel="canonical" href="{SITE}{code}/">')
    page = page.replace(f'<meta property="og:url" content="{SITE}">', f'<meta property="og:url" content="{SITE}{code}/">')
    page = page.replace('<a class="brand" href="./">', '<a class="brand" href="../">')
    page = page.replace('<a href="zh/">中文</a>', '<a href="../">English</a>')
    page = page.replace(f'href="{STORE}"', f'href="{STORE}?hl={hl}"')
    page = re.sub(r'<script type="application/ld\+json">.*?</script>\n', '', page, flags=re.S)
    page = add_links(page, '../', f'{code}/')
    (ROOT / code).mkdir(exist_ok=True)
    (ROOT / code / 'index.html').write_text(page, encoding='utf-8')
    print(code, 'ok |', re.search(r'<h1>(.*?)</h1>', page).group(1))


def main(argv):
    for code in argv or LANGS:
        make(code)
    for path, prefix, current in [('index.html', '', ''), ('zh/index.html', '../', 'zh/')]:
        p = ROOT / path
        p.write_text(add_links(p.read_text(encoding='utf-8'), prefix, current), encoding='utf-8')
    sm = ''.join(f'  <url><loc>{SITE}{path}</loc></url>\n' for path, _, _ in MENU)
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + sm + '</urlset>\n', encoding='utf-8')


if __name__ == '__main__':
    main(sys.argv[1:])
