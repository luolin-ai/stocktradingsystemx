# 事先已设置：
$env:OPENAI_BASE_URL="https://openrouter.ai/api/v1"
$env:OPENAI_API_KEY ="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"
$site="https://innoxai.com"; $title="INNOX AI"
$mdl="openai/gpt-5"

$body = @{
  model=$mdl;
  messages=@(@{role="user";content="Hi, say hello in one short sentence."})
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Uri "$($env:OPENAI_BASE_URL)/chat/completions" -Method Post `
  -Headers @{ Authorization="Bearer $($env:OPENAI_API_KEY)"; "HTTP-Referer"=$site; "X-Title"=$title } `
  -ContentType "application/json" -Body $body