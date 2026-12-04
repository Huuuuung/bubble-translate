# 给气泡翻译申请一个 API key

气泡翻译没有自己的服务器。漫画页面从你的浏览器直接发给 AI 模型，用的是**你自己的 key**。只需要申请一次。按你在哪里选：

| 你在 | 用 | 费用 |
|---|---|---|
| 大多数国家和地区 | **Google Gemini** | 有免费额度（每天有次数上限），够试用、看几话 |
| 中国大陆 | **DeepSeek**（大陆用不了 Gemini） | 按量付费，每页约 0.001 美元 |
| 欧盟、英国、瑞士 | DeepSeek，或开通计费的 Gemini | 见下面的说明 |
| 想在自己电脑上跑 | Ollama 或 LM Studio + 能看图的模型 | 免费 |

装好插件后，设置页会自己打开。之后也可以随时打开：右键插件图标 → **选项** → 「第一次用？打开上手指南」。

## Gemini（免费额度）

1. 打开 **[aistudio.google.com/apikey](https://aistudio.google.com/apikey)**，用 Google 账号登录。
2. 点 **Create API key**，复制生成的 key（`AIza` 开头）。
3. 粘到插件设置页的输入框里，按 **检查并保存**。

免费额度每天有请求次数上限，Google 会不定期调整（[速率限制](https://ai.google.dev/gemini-api/docs/rate-limits)、[价格](https://ai.google.dev/gemini-api/docs/pricing)）。每翻一页算一次请求。用完了插件会提示你，第二天再用，或者换成 DeepSeek。

Gemini 只在[这些国家和地区](https://ai.google.dev/gemini-api/docs/available-regions)提供，名单里没有中国大陆。

**欧盟、英国、瑞士**：Google 的 [Gemini API 条款](https://ai.google.dev/gemini-api/terms)对这些地区的免费服务有限制。稳妥起见，用 DeepSeek，或者给 Gemini 项目开通计费。

## DeepSeek（按量付费，很便宜）

1. 打开 **[platform.deepseek.com](https://platform.deepseek.com/)**，注册，在「充值」页充一点钱（几块钱能用很久）。
2. 打开 **[API keys](https://platform.deepseek.com/api_keys)** → 创建新的 API key，复制（`sk-` 开头）。
3. 粘到插件设置页，按 **检查并保存**。

插件用的是能读图的 `deepseek-flash`。按[官方价格](https://api-docs.deepseek.com/quick_start/pricing/)，一页（约 3,000 个输入 token、几百个输出 token）闲时约 0.0006 美元，高峰时段约 0.0013 美元。余额用完插件会提示。

## 其他服务

打开插件的 **选项**，选 **自定义（OpenAI 兼容接口）**，填接口地址、key 和模型。模型必须能读图。例子见 [README](../README.zh-CN.md)：OpenAI、OpenRouter、阿里云百炼（通义千问）、Ollama、LM Studio（后两个在自己电脑上跑，不用 key）。

## key 安全吗？

key 只存在你的浏览器里（`chrome.storage.local`），只会随每一页发给你选的服务。没有气泡翻译服务器，不用注册账号，没有统计。见 [PRIVACY.md](../PRIVACY.md)。
