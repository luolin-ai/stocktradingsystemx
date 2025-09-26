import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: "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",
  defaultHeaders: {
    "HTTP-Referer": "https://innoxai.com",
    "X-Title": "INNOX AI",
  },
});

const res = await client.chat.completions.create({
  model: "openai/gpt-5",
  messages: [{ role: "user", content: "用一句话自我介绍" }],
});

console.log(res.choices[0].message);