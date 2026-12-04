<p align="center"><img src="extension/icons/128.png" width="96"></p>

<h1 align="center">Bubble Translate</h1>

<p align="center">Translate manga on any web page with <b>your own</b> API key: DeepSeek, Gemini, or any OpenAI-compatible API.<br>
About 4 seconds and a fraction of a cent for two pages. No server, no subscription.</p>

<p align="center"><a href="https://chromewebstore.google.com/detail/fkmocdjmcokodbafkipdeokeammbbjnc"><b>Chrome Web Store</b></a> · <a href="https://huuuuung.github.io/bubble-translate/">Website</a> · <a href="docs/get-a-key.md">Get a key</a> · <a href="README.zh-CN.md">简体中文</a></p>

<p align="center"><img src="demo/before-after.jpg" width="820"></p>
<p align="center"><sub>Demo pages are original art made for this repo. Left: original. Right: Bubble Translate, DeepSeek, about 4 s.</sub></p>

<p align="center"><img src="demo/demo.gif" width="600"></p>
<p align="center"><sub>A real run: press the shortcut, about 4 seconds later the page is in English. Press again to restore.</sub></p>

## What it does

Press **Alt+Shift+J** (or click the icon) while reading. Bubble Translate:

1. takes a screenshot of what is on screen and finds the manga pages, including ones drawn on a `<canvas>`;
2. finds the speech bubbles and text **locally**, in your browser, and numbers them;
3. sends the page plus the numbered version to the model, which reads and translates each bubble;
4. wipes the original text and letters the translation back into the same bubble, with one font size per page.

Turn the page, scroll, or press the shortcut again to get the original back.

## Why

- **Cheap.** DeepSeek `deepseek-flash` costs about 3,000 tokens for two pages. Gemini Flash has a free tier. Or bring any OpenAI-compatible API, including a model running on your own computer.
- **Fast.** About 4 s for a two-page spread (thinking mode off).
- **Private.** Your key stays in your browser. Images go straight to the provider you choose, and nowhere else. See [PRIVACY.md](PRIVACY.md).
- **Works on most readers.** It works from a screenshot, so it doesn't care how the site draws its pages.

## Install

**[Add to Chrome from the Chrome Web Store](https://chromewebstore.google.com/detail/fkmocdjmcokodbafkipdeokeammbbjnc)** (also works in Edge, Brave and other Chromium browsers).

A setup page opens after install: try it on a sample page without a key, then get a key in about two minutes. Gemini has a free tier; in mainland China use DeepSeek. Step by step: **[docs/get-a-key.md](docs/get-a-key.md)**.

<details><summary>Or load it from source</summary>

1. Download this repo (Code → Download ZIP) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.

</details>

### Other models (OpenAI-compatible)

Choose **Custom (OpenAI-compatible)** in Options and fill in:

| | Base URL | Example model |
|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | any model that takes images |
| Alibaba DashScope (Qwen) | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-vl-plus` |
| Ollama (local) | `http://localhost:11434/v1` | a vision model, e.g. `qwen2.5vl` |
| LM Studio (local) | `http://localhost:1234/v1` | a vision model |

The model **must read images**. Leave the key empty for a local server. When you press **Test** or **Save**, Chrome asks once for access to that one site; the extension can't reach any other site you haven't allowed. If the server rejects DeepSeek's `thinking` switch or JSON mode, the extension retries without them.

Works in Chrome, Edge, Brave and other Chromium browsers.

## Tips

- Keep **thinking mode off**. It is 4–5× slower and rarely more accurate.
- Target language is set in Options (defaults to your browser language).
- Change the shortcut at `chrome://extensions/shortcuts`.

## Limits

- Vertical Japanese → horizontal text in the target language. Sound effects drawn into the art are left alone.
- Bubbles without a clear white inside (text over art, dark bubbles) are lettered on a small white label instead.
- Now and then a white face or object gets taken for a bubble.

## How it works

`render.js` finds white, closed regions with text-like dark marks inside (bubbles) and clusters of small dark marks (text blocks). The model gets two images: the clean page, and a copy with each bubble outlined and numbered. It answers with `{bubble, box, source, translation}` for each line. The extension checks each answer against the local detection (a box sitting on a different bubble gets moved there) and then letters the text. All of this is plain JavaScript with no build step.

## Please respect creators

This is a reading aid for manga you already have legal access to. Don't use it to redistribute translated pages. Support the official releases.

## License

[MIT](LICENSE)
