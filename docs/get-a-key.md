# Get an API key for Bubble Translate

Bubble Translate has no server of its own. It sends the manga page from your browser straight to an AI model, using **your own key**. You need one key, once. Pick by where you are:

| You are in | Use | Cost |
|---|---|---|
| Most countries | **Google Gemini** | Free tier with a daily request limit; enough to try it and read a few chapters |
| Mainland China | **DeepSeek** (Gemini isn't available there) | Pay as you go: about $0.001 per page |
| EU, UK, Switzerland | DeepSeek, or Gemini with billing turned on | See the note below |
| You'd rather run it yourself | Ollama or LM Studio with a vision model | Free, on your own computer |

After you install the extension, its setup page opens by itself. You can also open it any time: right-click the extension icon → **Options** → *New here? Open the setup guide*.

## Gemini (free tier)

1. Go to **[aistudio.google.com/apikey](https://aistudio.google.com/apikey)** and sign in with a Google account.
2. Click **Create API key**. Copy the key (it starts with `AIza`).
3. Paste it into the box on the extension's setup page and press **Check and save**.

The free tier has a daily limit on requests, and Google changes it from time to time ([rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [pricing](https://ai.google.dev/gemini-api/docs/pricing)). Each page you translate is one request. If you hit the limit, the extension tells you; wait until the next day, or switch to DeepSeek.

Gemini is offered only in [these countries and territories](https://ai.google.dev/gemini-api/docs/available-regions). Mainland China isn't on the list.

**EU, UK, Switzerland:** Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms) limit the free (unpaid) services for users there. To stay on the safe side, use DeepSeek, or turn on billing for your Gemini project.

## DeepSeek (pay as you go, very cheap)

1. Go to **[platform.deepseek.com](https://platform.deepseek.com/)**, sign up, and add a small top-up on the *Top up* page (a few dollars lasts a long time).
2. Open **[API keys](https://platform.deepseek.com/api_keys)** → *Create new API key*. Copy it (it starts with `sk-`).
3. Paste it into the extension's setup page and press **Check and save**.

The extension uses `deepseek-flash`, which reads images. At the [listed prices](https://api-docs.deepseek.com/quick_start/pricing/) a page (about 3,000 tokens in, a few hundred out) costs about $0.0006 off-peak and $0.0013 at peak hours. If the balance runs out, the extension says so.

## Other providers

Open the extension's **Options**, choose **Custom (OpenAI-compatible)**, and fill in the base URL, key and model. The model must read images. Examples are in the [README](../README.md#other-models-openai-compatible): OpenAI, OpenRouter, Alibaba DashScope (Qwen), Ollama and LM Studio (both run on your own computer, no key needed).

## Is my key safe?

The key is stored only in your browser (`chrome.storage.local`). It is sent only to the provider you chose, with each page. There is no Bubble Translate server, no account and no analytics. See [PRIVACY.md](../PRIVACY.md).
