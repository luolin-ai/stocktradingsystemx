# 量化交易策略評估師 · 工具與時間口徑（**美國時間為主**）  
*Markdown 版工具手冊與調用模板，可直接拷貝使用*

---

## 1) 時間口徑與規範（**America/New_York 為主；DST 自動處理**）

- **主時區**：`America/New_York`（美東時間，含夏令時/冬令時自動切換）。  
- **時間輸入**：原始欄位 `Date, Time` 視為 **美東當地時間**；若帶時區偏移則以原偏移為準。  
- **時間輸出**：所有關鍵時間同時給出 **ET（主）/ UTC（括註）**；如需面向台北讀者，可選擇性再括註 **Asia/Taipei**。  
- **期權到期口徑**：美股權證/期權的 **最後交易時點**按到期日 **16:00:00 ET**；`days_to_expiry` 以該時點為終點計算。  
- **日內/歷史拉數**：請以 ET 對齊交易日邊界（常規時段 09:30–16:00 ET；是否含盤前/盤後需顯式指定）。  

> **時間轉換示例（演算法）**  
> `entry_ts_et = parse(Date + ' ' + Time, tz='America/New_York')`  
> `entry_ts_utc = toUTC(entry_ts_et)`（必要時 `entry_ts_taipei = toZone(entry_ts_et,'Asia/Taipei')`）

---

## 2) 最小輸入欄位（使用者提供）

```csv
Date,Time,Symbol,Quantity,Price,Side,Option,Commission,TransFee,ECNFee
```

- `Side`：`Buy|Sell`  
- `Option`：如 `AI240216 26.5C`（美股 OCC 標準：`{UNDERLYING}{YYMMDD} {STRIKE}{C/P}`）  
- **若非美股期權**：請同時提供 `contractMultiplier` 與 `currency`（未提供則預設 `multiplier=100`、`USD` 並在報告中標註）。

---

## 3) 工具清單與**正確時間**調用模板

### 🕒 系統時間
**getNow**（回傳 ET 與 UTC，ET 為主）
```json
{ "tool": "getNow", "payload": { "timezone": "America/New_York", "format": "YYYY-MM-DD HH:mm:ss", "withUTC": true } }
```

### 📥 資料導入/清洗
**readTrades**（讀入最小欄位表）
```json
{ "tool": "readTrades", "payload": { "path": "{file_path_or_raw}", "format": "csv", "encoding": "utf-8", "header": true, "delimiter": "," } }
```

**detectSchema**（欄位映射 → 標準欄位）
```json
{ "tool": "detectSchema", "payload": { "aliases": { "Date": ["date"], "Time": ["time"], "Symbol": ["symbol","ticker"], "Quantity": ["qty","contracts"], "Price": ["price","fill_price"], "Side": ["side","buy_sell"], "Option": ["option","contract"], "Commission": ["commission"], "TransFee": ["trans_fee"], "ECNFee": ["ecn_fee"] } } }
```

**normalizeTrades**（**ET 主時區**、方向/單位標準化、期權乘數）
```json
{ "tool": "normalizeTrades", "payload": {
  "timezone": "America/New_York",
  "sideMap": { "Buy": 1, "Sell": -1 },
  "defaultOptionMultiplier": 100,
  "priceDecimals": 6, "qtyDecimals": 6
} }
```

**validatePnL**（費用合計與一致性）
```json
{ "tool": "validatePnL", "payload": { "rules": ["fee_total = Commission + TransFee + ECNFee"] } }
```

### ⛽ 費率零缺口補全（tavily_*）
> 用於核對券商/交易所費率表；與時間無時區依賴，但請標註抓取日期（ET/UTC）
```json
{ "tool": "tavily_search", "payload": {
  "query": "{broker|exchange} fee schedule OR 手續費 {market}",
  "topic": "news", "time_range": "year", "max_results": 10,
  "search_depth": "advanced", "include_raw_content": true
} }
```
```json
{ "tool": "tavily_crawl", "payload": {
  "url": "{fee_page_url}", "max_depth": 2, "format": "markdown",
  "extract_depth": "basic",
  "instructions": "提取佣金/每股或每合約/平台月費/交易所費/監管稅/分級與保底；保留表格與下載連結。",
  "follow_external": false, "deduplicate": true
} }
```
```json
{ "tool": "tavily_map", "payload": {
  "source": "{tavily_extract.output}",
  "schema": {
    "commission_per_contract": "number", "exchange_taker": "number", "exchange_maker": "number",
    "stamp_duty": "number", "regulatory_fee": "number", "min_fee": "number",
    "currency": "string", "sources": "string[]", "notes": "string"
  }, "dedupe": "sources"
} }
```

### 📈 市場數據/交易日曆（**ET 對齊**）
**mktPriceHistory**（對齊 ET，常規時段預設）
```json
{ "tool": "mktPriceHistory", "payload": {
  "symbols": ["{UNDERLYING}"],
  "interval": "1m",
  "start": "{YYYY-MM-DD} 09:30:00",
  "end":   "{YYYY-MM-DD} 16:00:00",
  "session": "regular",
  "timezone": "America/New_York",
  "adjust": true
} }
```

**tradingCalendar**（NYSE / NASDAQ / CBOE，**返回 ET 邊界**）
```json
{ "tool": "tradingCalendar", "payload": {
  "market": "{NYSE|NASDAQ|CBOE}",
  "start": "{YYYY-MM-DD}",
  "end": "{YYYY-MM-DD}",
  "timezone": "America/New_York"
} }
```

### 🧮 指標與壓力測試（**以 ET 計算天數/到期**）
**metricsEngine**（費率比、到期天數、Break-even）
```json
{ "tool": "metricsEngine", "payload": {
  "compute": ["fee_total","fee_per_contract","premium_per_contract","premium_total","fee_ratio_on_premium","days_to_expiry","max_loss","break_even_price"],
  "assumptions": { "optionMultiplier": 100, "currency": "USD", "expiryCutoffET": "16:00:00" },
  "timezone": "America/New_York"
} }
```

**costStressTest**（費率/滑點敏感度）
```json
{ "tool": "costStressTest", "payload": {
  "feeMultiplier": 1.2, "slippage_bp_add": 5,
  "recalc": ["fee_ratio_on_premium"]
} }
```

---

## 4) 一鍵批處理（**ET 主 → 解析 → 計算 → 壓測**）

```json
[
  { "task": "getNow", "payload": { "timezone": "America/New_York", "format": "YYYY-MM-DD HH:mm:ss", "withUTC": true } },
  { "task": "readTrades", "payload": { "path": "{file_or_raw}", "format": "csv", "encoding": "utf-8", "header": true, "delimiter": "," } },
  { "task": "detectSchema", "payload": { "aliases": { "Date": ["date"], "Time": ["time"], "Symbol": ["symbol","ticker"], "Quantity": ["qty","contracts"], "Price": ["price"], "Side": ["side"], "Option": ["option"], "Commission": ["commission"], "TransFee": ["trans_fee"], "ECNFee": ["ecn_fee"] } } },
  { "task": "normalizeTrades", "payload": { "timezone": "America/New_York", "defaultOptionMultiplier": 100, "sideMap": { "Buy": 1, "Sell": -1 } } },
  { "task": "validatePnL", "payload": { "rules": ["fee_total = Commission + TransFee + ECNFee"] } },
  { "task": "metricsEngine", "payload": { "compute": ["fee_total","fee_per_contract","premium_per_contract","premium_total","fee_ratio_on_premium","days_to_expiry","max_loss","break_even_price"], "assumptions": { "optionMultiplier": 100, "currency": "USD", "expiryCutoffET": "16:00:00" }, "timezone": "America/New_York" } },
  { "task": "costStressTest", "payload": { "feeMultiplier": 1.2, "slippage_bp_add": 5, "recalc": ["fee_ratio_on_premium"] } }
]
```

---

## 5) 資料映射（最小欄位 → 標準欄位，**ET 主**）

- `entry_time_et = parse(Date + ' ' + Time, 'America/New_York')`
- `entry_time_utc = toUTC(entry_time_et)`
- `symbol = Symbol`
- `qty = Quantity`（期權＝合約數）
- `entry_price = Price`（期權為**每股**權利金）
- `side = +1/-1`（Buy=+1, Sell=-1）
- `option_code = Option`（例：`AI240216 26.5C` → `underlying=AI, expiry=2024-02-16, strike=26.5, callPut=C`）
- `fee_total = Commission + TransFee + ECNFee`
- **推導**：
  - `premium_per_contract = entry_price × contractMultiplier`
  - `premium_total = premium_per_contract × qty`
  - `fee_per_contract = fee_total / qty`
  - `fee_ratio_on_premium = fee_total / premium_total`
  - `days_to_expiry = max(0, expiry(16:00:00 ET) − entry_time_et)`
  - （買權 BE）`break_even_price = strike + (premium_per_contract/100 + fee_per_contract/100)`

---

## 6) Quick Demo（按你提供的單筆資料 · **ET 主口徑**）

**輸入**
```csv
Date,Time,Symbol,Quantity,Price,Side,Option,Commission,TransFee,ECNFee
2024/02/06,10:52:57,AI,2,0.59000,Buy,AI240216 26.5C,1.99,1.09,0.00
```

**計算（假設：`multiplier=100`, `currency=USD`）**
- `fee_total = 1.99 + 1.09 + 0.00 = 3.08`
- `premium_per_contract = 0.59 × 100 = 59.00`
- `premium_total = 59.00 × 2 = 118.00`
- `fee_per_contract = 3.08 ÷ 2 = 1.54`
- `fee_ratio_on_premium = 3.08 ÷ 118.00 ≈ 2.61%`
- `entry_time_et = 2024-02-06 10:52:57 ET`（= **2024-02-06 15:52:57 UTC**）
- `expiry_cutoff_et = 2024-02-16 16:00:00 ET`
- `days_to_expiry ≈ 10 天（含 9 個交易日；不跨節假日）`
- 買權 **Break-even**（含費用）  
  `= 26.5 + (59/100 + 1.54/100) = 26.5 + 0.6054 ≈ 27.11 USD`
- **最大虧損（買方）**：`premium_total + fee_total = 118.00 + 3.08 = 121.08 USD`

> **時間展示規範示例**：  
> `成交時間：2024-02-06 10:52:57 ET（2024-02-06 15:52:57 UTC）`

---

## 7) 報告輸出段落（建議）

1. **體結論**：淨/毛、費率佔比、E 值脆弱性（若無平倉，聚焦成本與行為品質）。  
2. **關鍵觀察（5–8 條）**：成本結構（`fee_ratio_on_premium`）、到期壓力（`days_to_expiry`）、Break-even、（若有）滑點/成交品質、集中度等。  
3. **可執行建議（3–6 條）**：費率目標（如降至 ≤2%）、限價單/合併委託降費、到期選擇（延長天期）、盈虧比≥2:1 等。  
4. **總結**：明確“正期望但被成本侵蝕/需降頻控費”或“勝率接近隨機且 E 值脆弱”。

---

## 8) 視覺化（Chart.js 片段；標題標明 ET）

```html
<canvas id="feeGauge" width="420" height="240"></canvas>
<script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.min.js"></script>
<script>
(function(){
  const v = 2.61; // fee_ratio_on_premium (%)，示例值
  new Chart(document.getElementById('feeGauge').getContext('2d'), {
    type: 'doughnut',
    data: { labels: ['費率%','剩餘'],
      datasets: [{ data: [v, Math.max(0, 10 - v) ]}]},
    options: { plugins:{ title:{ display:true, text:'費率佔比（ET 基準）' } } }
  });
})();
</script>
```

---

## 9) 風險與口徑補充

- **時區嚴格以 ET 為主**：所有時間計算（到期、交易日、回溯窗口）均以 `America/New_York` 對齊，並同步提供 UTC。  
- **選擇權到期口徑**：範本以週/月權的 **最後交易時點 16:00 ET** 為基準；對少數歐式/特殊產品請以合約說明覆蓋。  
- **拉數時間窗**：`mktPriceHistory`、`tradingCalendar` 的 `start/end` 必帶 ET 與 `session`（是否含盤前/盤後）。  
- **缺失資訊**：若無 `currency/contractMultiplier/market`，將在報告中以【需補充：…】標註並用預設值計算（同時明示）。  

> 以上模板可直接整合到你的提示詞或評估流程中，確保**數據時間以美國時間為主**且可審計可復現。
