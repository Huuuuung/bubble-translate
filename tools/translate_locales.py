"""Translate extension/_locales/en/messages.json into other UI languages with DeepSeek.

  python tools/translate_locales.py es pt_BR id ...     (all of LOCALES when none given)
  python tools/translate_locales.py --only key1,key2 es  (just these keys, merged into the existing file)

The key comes from the DEEPSEEK_API_KEY environment variable and is never printed or stored.
Checks on every answer: same keys, every $placeholder$ kept, product names and the shortcut kept.
"""
import json, os, pathlib, re, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'extension' / '_locales'
LOCALES = {
    'es': 'Spanish', 'pt_BR': 'Brazilian Portuguese', 'id': 'Indonesian', 'vi': 'Vietnamese', 'th': 'Thai',
    'fr': 'French', 'de': 'German', 'ru': 'Russian', 'ko': 'Korean', 'it': 'Italian', 'pl': 'Polish',
    'tr': 'Turkish', 'ms': 'Malay', 'fil': 'Filipino', 'zh_TW': 'Traditional Chinese (Taiwan)',
}
KEEP = ['DeepSeek', 'Gemini', 'Alt+Shift+J', 'AIza', 'sk-', 'OpenAI', 'OpenRouter', 'Ollama', 'LM Studio',
        'aistudio.google.com/apikey', 'Bubble Translate', 'https://', 'http://', '/chat/completions', 'Chrome']

RULES = """You translate the user interface of a Chrome extension, "Bubble Translate", that translates manga pages inside their speech bubbles.
Translate every value of the JSON object into {lang}. Return the same JSON object with the same keys, values translated.
- Keep exactly as written: tokens like $p1$ and $e$, the shortcut "Alt+Shift+J", URLs, file names, button labels quoted from Google's site ("Create API key"), and product names: Bubble Translate, DeepSeek, Gemini, Google AI Studio, OpenAI, OpenRouter, Qwen, Ollama, LM Studio, Chrome, Chrome Web Store.
- Key prefixes "AIza" and "sk-" stay as they are. "API key" may be translated the way {lang} speakers usually say it.
- "extName" is the name in the store: keep "Bubble Translate" and translate "Manga Translator" with the words readers of {lang} search for.
- Plain, friendly, short. Same tone as the English. No added words, no exclamation marks the English doesn't have.
- "manga" stays "manga" where that is the usual word in {lang} (use the local word when readers say that instead, e.g. Korean 만화, Vietnamese truyện tranh/manga, Thai มังงะ).
Return JSON only."""


def ask(lang, strings):
    body = {
        'model': 'deepseek-flash',
        'messages': [{'role': 'system', 'content': RULES.format(lang=lang)}, {'role': 'user', 'content': json.dumps(strings, ensure_ascii=False)}],
        'response_format': {'type': 'json_object'},
        'thinking': {'type': 'disabled'},
        'temperature': 0.2,
    }
    req = urllib.request.Request('https://api.deepseek.com/chat/completions', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ['DEEPSEEK_API_KEY']})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(json.loads(r.read())['choices'][0]['message']['content'])


def problems(src, out):
    bad = []
    if set(src) != set(out):
        bad.append(f'keys differ: missing {sorted(set(src) - set(out))} extra {sorted(set(out) - set(src))}')
    for k, v in src.items():
        o = out.get(k, '')
        if not isinstance(o, str) or not o.strip():
            bad.append(f'{k}: empty'); continue
        if sorted(re.findall(r'\$\w+\$', v)) != sorted(re.findall(r'\$\w+\$', o)):
            bad.append(f'{k}: placeholders {re.findall(r"[$]\w+[$]", v)} -> {re.findall(r"[$]\w+[$]", o)}')
        for w in KEEP:
            if w in v and w not in o:
                bad.append(f'{k}: lost "{w}"')
    return bad


def main(argv):
    only = None
    if argv[:1] == ['--only']:
        only, argv = set(argv[1].split(',')), argv[2:]
    en = json.load(open(ROOT / 'en' / 'messages.json', encoding='utf-8'))
    src = {k: v['message'] for k, v in en.items() if not only or k in only}
    for loc in argv or LOCALES:
        lang = LOCALES[loc]
        for attempt in range(3):
            out = ask(lang, src)
            bad = problems(src, out)
            if not bad:
                break
            print(loc, 'retry', attempt + 1, '; '.join(bad)[:300])
        else:
            print(loc, 'FAILED:', '; '.join(bad)[:500]); continue
        f = ROOT / loc / 'messages.json'
        cur = json.load(open(f, encoding='utf-8')) if f.exists() else {}
        for k, v in en.items():
            if k in out:
                cur[k] = {**v, 'message': out[k]}  # keeps the placeholders block from English
        f.parent.mkdir(exist_ok=True)
        f.write_text(json.dumps(cur, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(loc, 'ok', len(out), 'strings |', out.get('extName', ''))


if __name__ == '__main__':
    main(sys.argv[1:])
