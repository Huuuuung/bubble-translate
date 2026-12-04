# Post drafts (for the places that need your login)

Written 2026-12-05 for v0.3.x. Each one is ready to paste. Post one or two a day, not all at once, and stay for an hour to answer comments. Links:
- Store: https://chromewebstore.google.com/detail/fkmocdjmcokodbafkipdeokeammbbjnc
- GitHub: https://github.com/Huuuuung/bubble-translate
- GIF for posts that take images: `demo/demo.gif` (English), `demo/demo.zh-CN.gif` (Chinese)

Already done without your login (12-05 night): GitHub releases v0.3.0 and v0.3.1, the website (huuuuung.github.io/bubble-translate), two awesome-list PRs (xyNNN/awesome-chrome #275, taishi-i/awesome-japanese-nlp-resources #41), repo topics and homepage.

---

## 1. Hacker News — Show HN (best on a weekday, 8–10 am US Eastern = 9–11 pm MYT)

Title (≤80 chars):
```
Show HN: Bubble Translate – translate manga inside its speech bubbles, BYO key
```
URL: the GitHub link. Then add this as the first comment:
```
Hi HN. I read raw manga and got tired of OCR overlays that float text over the art, so I made a Chrome extension that letters the translation back into the original bubbles.

How it works: it takes a screenshot of the tab, finds and numbers the speech bubbles in plain JavaScript (flood-fills closed white areas and keeps the ones holding many small dark marks, i.e. glyphs), and sends the page with the numbers drawn on it to a vision model. The model only has to answer "bubble 3: ...", so the text lands in the right place instead of wherever the model guesses a box is. Then it wipes the bubble and fits the text to its shape, vertical for CJK targets.

You bring your own key: Gemini's free tier works, DeepSeek is about $0.001 a page, or any OpenAI-compatible endpoint including Ollama/LM Studio. There's no server of mine in between and no analytics. Two pages take about four seconds.

It's MIT. The weak spots I know of: sound effects drawn into the art (it leaves those alone), and text written straight onto busy artwork. I'd like to hear where it breaks for you.
```

## 2. Reddit

Read each subreddit's rules the same day before posting; some only allow self-promotion in a weekly thread.

**r/LocalLLaMA** (fits: works with Ollama / LM Studio vision models). Flair: Resources / Other.
```
Title: I made a manga translator extension that works with local vision models (Ollama / LM Studio)

Chrome extension, MIT: press Alt+Shift+J on a manga page and the translation is lettered into the original speech bubbles.

The trick that made small models usable: the extension finds and numbers the bubbles itself (plain JS on the screenshot) and draws the numbers on the image, so the model only has to answer "3: text" instead of returning bounding boxes. That works with much weaker vision models than box-prediction does.

Settings → Custom (OpenAI-compatible) → http://localhost:11434/v1 and a vision model (qwen2.5-vl etc.). Gemini and DeepSeek keys work too.

GitHub: https://github.com/Huuuuung/bubble-translate
Would love reports on which local models do well.
```
Attach `demo/demo.gif`.

**r/chrome_extensions**
```
Title: Bubble Translate – one key translates a manga page inside its own speech bubbles (open source, bring your own key)

[GIF]
Finds the bubbles, wipes the Japanese, letters the translation back in, sized to fit. Works on canvas readers too because it works from a screenshot. Free Gemini key or DeepSeek (well under a cent a page). No server, no tracking, 17 UI languages.
Store: <store link> · Source: <GitHub link>
```

**r/SideProject**: same text as r/chrome_extensions, plus one line: "Solo project; the hard part was getting the text into the right bubble — happy to talk about that."

Not recommended: r/manga (bans scanlation tools and self-promo).

## 3. V2EX（节点：分享创造）
```
标题：做了个生肉漫画翻译插件：按一个键，译文直接排进原来的对话框（开源，自带 key）

装上后会打开上手页，不填 key 也能先看示例页的翻译效果。

原理：插件先在截图上用 JS 找出每个对话框并编号，把编号画在图上一起发给视觉模型，模型只需要回答「3 号：……」，所以译文不会飘到画面上；然后抹掉原文、按气泡形状排字，中文保留竖排。

key 用你自己的：大陆用 DeepSeek（两页不到一分钱），也能接任何 OpenAI 兼容接口，包括 Ollama / LM Studio 本地模型。没有我们的服务器，没有统计。

商店：<商店链接>
GitHub：https://github.com/Huuuuung/bubble-translate
欢迎拿各种漫画站来试，哪里翻车告诉我。
```
附 `demo/demo.zh-CN.gif`。

## 4. Product Hunt (needs an account; schedule for 00:01 Pacific = 4:01 pm MYT)
- Name: Bubble Translate
- Tagline (≤60): `Translate manga right inside its speech bubbles`
- Topics: Chrome Extensions, Artificial Intelligence, Open Source
- Description:
```
Press one key on any manga page: Bubble Translate finds the speech bubbles, wipes the original text and letters the translation back in, sized to fit. A setup page lets you see it work before you add a key. Use Gemini's free tier, DeepSeek, or a local model. Open source, no server, no tracking.
```
- Gallery: `store/out/en/shot_0_setup.png`, then the other store screenshots, then the GIF.
- First comment: the HN comment above.

## 5. Edge Add-ons (Microsoft Partner Center)
Needs a Microsoft account to register (free). Upload `dist/bubble-translate-0.3.2.zip` unchanged, paste the descriptions from `store/descriptions/`, privacy and permission notes from `listing.md`. Details in `listing_v0.3.md`.
