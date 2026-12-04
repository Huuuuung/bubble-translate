"""Translate the English store description in store/listing_v0.3.md into the dashboard languages.

  python tools/translate_listing.py [locale ...]     -> store/descriptions/<locale>.txt
The key comes from DEEPSEEK_API_KEY (never printed or stored).
"""
import json, os, pathlib, re, sys, urllib.request

HERE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(HERE / 'tools'))
from translate_locales import LOCALES  # noqa: E402

KEEP = ['Alt+Shift+J', 'https://github.com/Huuuuung/bubble-translate', 'DeepSeek', 'Gemini', 'OpenAI', 'OpenRouter', 'Ollama', 'LM Studio', 'Bubble Translate']
RULES = """Translate this Chrome Web Store description of the extension "Bubble Translate" into {lang}.
- It will be read by manga readers who search the store in {lang}. Put the words they search for (manga translator, raw manga, translate manga) in the first sentence, in the way {lang} readers say them.
- Keep the layout: the same line breaks, the same section headings in capitals where {lang} has capitals, the same bullet character "•".
- Keep exactly: Alt+Shift+J, the URL, and the product names Bubble Translate, Google Gemini, DeepSeek, OpenAI, OpenRouter, Qwen, Ollama, LM Studio, canvas.
- Plain and friendly, no added claims, no exclamation marks. Translate the list of languages into {lang} names.
Reply with JSON: {{"text": "..."}}"""


def ask(lang, text):
    body = {'model': 'deepseek-flash', 'temperature': 0.2, 'thinking': {'type': 'disabled'}, 'response_format': {'type': 'json_object'},
            'messages': [{'role': 'system', 'content': RULES.format(lang=lang)}, {'role': 'user', 'content': text}]}
    req = urllib.request.Request('https://api.deepseek.com/chat/completions', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ['DEEPSEEK_API_KEY']})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(json.loads(r.read())['choices'][0]['message']['content'])['text']


def main(argv):
    md = (HERE / 'store' / 'listing_v0.3.md').read_text(encoding='utf-8')
    en = re.search(r'## Description \(English\)\s*```\n(.*?)```', md, re.S).group(1).strip()
    outdir = HERE / 'store' / 'descriptions'
    outdir.mkdir(exist_ok=True)
    (outdir / 'en.txt').write_text(en + '\n', encoding='utf-8')
    zh = re.search(r'## Description \(简体中文\)\s*```\n(.*?)```', md, re.S).group(1).strip()
    (outdir / 'zh_CN.txt').write_text(zh + '\n', encoding='utf-8')
    for loc in argv or LOCALES:
        for attempt in range(3):
            out = ask(LOCALES[loc], en).strip()
            lost = [w for w in KEEP if w not in out]
            if not lost and len(out) < 16000 and out.count('•') >= en.count('•') - 1:
                break
            print(loc, 'retry', attempt + 1, 'lost', lost, 'bullets', out.count('•'))
        else:
            print(loc, 'FAILED'); continue
        (outdir / f'{loc}.txt').write_text(out + '\n', encoding='utf-8')
        print(loc, 'ok |', out.splitlines()[0][:90])


if __name__ == '__main__':
    main(sys.argv[1:])
