"""Add or update UI strings in extension/_locales/<locale>/messages.json.

Usage: python tools/add_strings.py <strings.json>
strings.json: {"en": {"key": "text with $1"}, "zh_CN": {...}, ...}
$1..$9 in the text become Chrome i18n placeholders automatically.
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'extension' / '_locales'

def entry(text):
    nums = sorted(set(re.findall(r'\$(\d)', text)))
    if not nums:
        return {'message': text}
    msg = re.sub(r'\$(\d)', lambda m: f'$p{m.group(1)}$', text)
    return {'message': msg, 'placeholders': {f'p{n}': {'content': f'${n}'} for n in nums}}

def main(path):
    data = json.load(open(path, encoding='utf-8'))
    for loc, strings in data.items():
        f = ROOT / loc / 'messages.json'
        f.parent.mkdir(parents=True, exist_ok=True)
        cur = json.load(open(f, encoding='utf-8')) if f.exists() else {}
        for k, v in strings.items():
            cur[k] = entry(v)
        f.write_text(json.dumps(cur, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(loc, len(strings), 'strings ->', f.name)

if __name__ == '__main__':
    main(sys.argv[1])
