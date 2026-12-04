# Store listing for v0.3.1 (paste into the Chrome Web Store dashboard, and Edge Add-ons)

What changed from the v0.2 listing (`listing.md`, still valid for the Privacy and Distribution tabs):
- The first lines carry the words people search for (manga translator, raw manga, translate manga) and say it works with a free key.
- New section about the setup page (sample page without a key, free Gemini key).
- 15 more languages: the name and summary come from `extension/_locales/*/messages.json`; the long descriptions are in `store/descriptions/<locale>.txt`, one per dashboard language.
- Permissions are unchanged from v0.2 (no new review questions). The package grows from about 51 KB to about 0.5 MB (the sample page for the setup page and its translation in 18 languages).

## Description (English)

```
Manga translator for raw manga: press one key and the whole page is translated right inside its speech bubbles.

Press Alt+Shift+J (or click the icon) on any manga page. Bubble Translate finds the speech bubbles, wipes the original Japanese and letters the translation back into the same bubbles, sized to fit. Press again, scroll or turn the page to get the original back.

START IN TWO MINUTES
• After you install, a setup page opens with a sample manga page: see a translation before you set anything up.
• Then paste an API key. Google Gemini has a free tier (with a daily limit); the page walks you through getting a key in three steps. In mainland China, use DeepSeek: two pages cost less than a cent.

HOW IT WORKS
• It finds and numbers every bubble on the page first, so the AI only has to say which line goes where. Text lands in the right bubble instead of floating over the art.
• Works on almost any site and reader, including pages drawn on a canvas: it translates what's on your screen.
• Long-strip reader? Turn on auto mode in the settings and each new screen is translated when you stop scrolling. Esc stops it.
• Translate into English, Spanish, Portuguese, Indonesian, Vietnamese, Thai, Korean, Chinese, French, German, Russian or any language the model knows.

BRING YOUR OWN KEY
• Google Gemini, DeepSeek, or any OpenAI-compatible API (OpenAI, OpenRouter, Qwen, or a local model with Ollama or LM Studio). No subscription, no account with us.
• About four seconds for two pages.

PRIVACY
• There is no server of ours. Screenshots of the page go straight from your browser to the AI provider you picked, and nowhere else.
• Your key is stored only in your browser.
• No analytics, no tracking, no remote code.

A reading aid for manga you already have access to; please support official releases.
Free and open source (MIT): https://github.com/Huuuuung/bubble-translate
```

## Description (简体中文)

```
生肉漫画翻译插件：按一个键，整页漫画直接在原来的对话框里变成你的语言。

在任意漫画页按 Alt+Shift+J（或点插件图标），气泡翻译会找出对话框、抹掉日文原文，把译文排回原来的气泡里，字号自动适配。再按一次、滚动或翻页就恢复原图。

两分钟上手
• 装好后会打开上手页，里面有一页示例漫画：什么都不用设置，先看翻译效果。
• 然后粘贴一个 API key。Google Gemini 有免费额度（每天有次数上限），上手页三步教你拿到 key。中国大陆请用 DeepSeek：两页不到一分钱。

原理
• 先找出页面上每个对话框并编号，AI 只需要说哪句放进几号框，译文不会飘到画面上。
• 几乎所有网站和阅读器都能用，包括用 canvas 画的页面：它翻译的是你屏幕上看到的内容。
• 看长条漫？在设置里打开自动模式，滚动停下后新的一屏会自动翻译，按 Esc 停止。
• 可以译成中文、英文、韩文、西班牙文、印尼文、越南文、泰文，或模型懂的任何语言。

用你自己的 key
• Google Gemini、DeepSeek，或任何 OpenAI 兼容接口（OpenAI、OpenRouter、通义千问，或用 Ollama / LM Studio 跑的本地模型）。不用订阅，也不用注册我们的账号。
• 两页大约 4 秒。

隐私
• 我们没有服务器。页面截图从你的浏览器直接发给你选的 AI 服务商，不经过别处。
• key 只存在你的浏览器里。
• 没有统计、没有追踪、没有远程代码。

这是帮你阅读已有漫画的工具，请支持正版。
免费开源（MIT）：https://github.com/Huuuuung/bubble-translate
```

## Graphics

Same as v0.2, plus one new first screenshot of the setup page (`store/out/<lang>/shot_0_setup.png`). Put it first: it shows the sample translation and the free key in one picture.

## Edge Add-ons (Microsoft Partner Center)

The same zip (`dist/bubble-translate-0.3.2.zip`) works in Edge unchanged. Paste the same descriptions. Category: Productivity. Privacy policy URL and permission notes: as in `listing.md`. The rating box links to the Chrome store; that's fine for Edge users too (they can rate there or ignore it).
