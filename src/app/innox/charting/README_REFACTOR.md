# Charting 分頁重構說明

- 入口：`/innox/charting` 會自動重定向到 `/innox/charting/overview?symbol=...`
- 佈局：`layout.tsx` 提供公共頭部（搜尋、基本行情展示）與分頁導覽（總覽/圖表/分析/估值）。
- 子頁：
  - `overview/page.tsx`：公司總覽與關鍵指標
  - `charts/page.tsx`：TradingCentral beats + 自研 K 線圖
  - `analysis/page.tsx`：股權結構 + 分析要點
  - `valuation/page.tsx`：AI DCF 模型估值 CTA（跳轉至 `/innox/charting/dcf`）

頁籤之間會自動保留 `symbol` 查詢參數。若需擴展其它分頁，參照當前實現複用即可。 