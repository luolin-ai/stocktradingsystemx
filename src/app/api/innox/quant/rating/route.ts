import { NextRequest, NextResponse } from 'next/server';

function toScore(value: number | null, goodHigh: number, badLow: number): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (goodHigh === badLow) return 50;
  const clamped = Math.max(Math.min(value, goodHigh), badLow);
  const ratio = (clamped - badLow) / (goodHigh - badLow);
  return Math.round(ratio * 100);
}

function invertScore(value: number | null, goodLow: number, badHigh: number): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (badHigh === goodLow) return 50;
  const clamped = Math.max(Math.min(value, badHigh), goodLow);
  const ratio = 1 - (clamped - goodLow) / (badHigh - goodLow);
  return Math.round(ratio * 100);
}

function num(v: any): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toColonSymbol(sym: string): string {
  const s = String(sym || '').trim();
  if (/\.HK$/i.test(s)) return `${s.replace(/\.HK$/i, '')}:HK`;
  return s;
}

function boost(x: number | null | undefined): number | null {
  if (x == null || !Number.isFinite(Number(x))) return null;
  const v = Number(x);
  // 加强型乐观校准：更明显抬升低分段，但不超过 100
  return Math.max(0, Math.min(100, Math.round(0.75 * v + 25)));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol') || '0700:HK';
  const normalize = (searchParams.get('normalize') || 'off').toLowerCase();
  const calibrate = (searchParams.get('calibrate') || 'off').toLowerCase();

  try {
    const [ovRes, prRes] = await Promise.all([
      fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/api/innox/upstream/overview?symbol=${encodeURIComponent(symbol)}&modules=price,summaryProfile,assetProfile,financialData,defaultKeyStatistics,summaryDetail`, { cache: 'no-store' }),
      fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/api/innox/upstream/prices/range?symbol=${encodeURIComponent(symbol)}&range=5y&interval=1d&include_meta=true`, { cache: 'no-store' })
    ]);

    const [ov, pr] = await Promise.all([ovRes.json().catch(() => null), prRes.json().catch(() => null)]);
    if (!ov?.success) {
      return NextResponse.json({ success: false, error: 'overview_upstream_failed' }, { status: 502 });
    }

    const raw = ov?.raw?.result?.[0] || {};
    const fin = raw?.financialData || {};
    const stats = raw?.defaultKeyStatistics || {};
    const summary = raw?.summaryDetail || {};
    const profile = raw?.assetProfile || raw?.summaryProfile || {};

    const pe = num(fin?.trailingPE?.raw ?? stats?.trailingPE?.raw ?? summary?.trailingPE?.raw);
    const pb = num(stats?.priceToBook?.raw);
    let divYield = num(summary?.dividendYield?.raw);
    if (divYield != null && Math.abs(divYield) <= 1) divYield = divYield * 100; // 百分比

    let roe = num(fin?.returnOnEquity?.raw);
    if (roe != null && Math.abs(roe) <= 1) roe = roe * 100;
    let grossMargin = num(fin?.grossMargins?.raw);
    if (grossMargin != null && Math.abs(grossMargin) <= 1) grossMargin = grossMargin * 100;
    let opMargin = num(fin?.operatingMargins?.raw);
    if (opMargin != null && Math.abs(opMargin) <= 1) opMargin = opMargin * 100;
    let revGrowth = num(fin?.revenueGrowth?.raw);
    if (revGrowth != null && Math.abs(revGrowth) <= 1) revGrowth = revGrowth * 100;
    let epsGrowth = num(fin?.earningsGrowth?.raw);
    if (epsGrowth != null && Math.abs(epsGrowth) <= 1) epsGrowth = epsGrowth * 100;

    // 动量（近 6 个月涨跌幅）
    const rows: any[] = Array.isArray(pr?.data?.candles) ? pr.data.candles : [];
    let momentumPct: number | null = null;
    if (rows.length > 0) {
      const sorted = [...rows].sort((a, b) => Number(a.time) - Number(b.time));
      const last = sorted[sorted.length - 1];
      const sixMonthsSec = 180 * 24 * 3600;
      const baseIdx = sorted.findIndex((c) => Number(c.time) >= Number(last.time) - sixMonthsSec);
      const base = baseIdx >= 0 ? sorted[baseIdx] : sorted[0];
      const baseClose = num(base?.close ?? base?.c);
      const lastClose = num(last?.close ?? last?.c);
      if (baseClose && lastClose && baseClose > 0) {
        momentumPct = ((lastClose - baseClose) / baseClose) * 100;
      }
    }

    // 子分（绝对）
    const valuation = (() => {
      const peScore = invertScore(pe, 8, 40);
      const pbScore = invertScore(pb, 1, 8);
      const dyScore = toScore(divYield, 8, 0);
      const arr = [peScore, pbScore, dyScore].filter((x) => x != null) as number[];
      return arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
    })();

    const growth = (() => {
      const r = toScore(revGrowth, 40, -10);
      const e = toScore(epsGrowth, 40, -10);
      const arr = [r, e].filter((x) => x != null) as number[];
      return arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
    })();

    const quality = (() => {
      const r = toScore(roe, 25, 0);
      const g = toScore(grossMargin, 70, 10);
      const o = toScore(opMargin, 40, 0);
      const arr = [r, g, o].filter((x) => x != null) as number[];
      return arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
    })();

    const momentum = toScore(momentumPct, 60, -30);
    const income = toScore(divYield, 8, 0);

    const arr = [valuation, growth, quality, momentum, income].filter((x) => x != null) as number[];
    const overall = arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;

    const result: any = {
      success: true,
      symbol,
      overall,
      factors: { valuation, growth, quality, momentum, income }
    };

    // 行业基准化（同业分位）
    if (normalize === 'industry') {
      const sector: string = String(profile?.sector || '').trim();
      const region = /:HK$|\.HK$/i.test(symbol) ? 'hk' : 'us';
      let peers: string[] = [];
      if (sector) {
        try {
          const payload = {
            size: 30,
            offset: 0,
            sortType: 'DESC',
            sortField: 'intradaymarketcap',
            quoteType: 'EQUITY',
            topOperator: 'AND',
            includeFields: ['ticker','sector'],
            query: { operator: 'and', operands: [{ operator: 'eq', operands: ['sector', sector] }] }
          };
          const resp = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/api/innox/screener/search?market=${region}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store'
          });
          const j = await resp.json().catch(() => null);
          const recs: any[] = j?.finance?.result?.[0]?.records || [];
          peers = recs.map((r: any) => toColonSymbol(String(r?.ticker || ''))).filter(Boolean);
        } catch {}
      }
      // 去重并移除自身
      peers = Array.from(new Set(peers)).filter((s) => s && s !== symbol).slice(0, 20);

      // 并发分批抓取同业评分（禁用嵌套标准化）
      const batchSize = 5;
      const peerScores: { valuation?: number|null; growth?: number|null; quality?: number|null; momentum?: number|null; income?: number|null }[] = [];
      for (let i = 0; i < peers.length; i += batchSize) {
        const batch = peers.slice(i, i + batchSize);
        const parts = await Promise.all(batch.map(async (s) => {
          try {
            const url = `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/api/innox/quant/rating?symbol=${encodeURIComponent(s)}&normalize=off`;
            const r = await fetch(url, { cache: 'no-store' });
            const j = await r.json().catch(() => null);
            if (j?.success) return j?.factors || null;
          } catch {}
          return null;
        }));
        parts.forEach((p) => { if (p) peerScores.push(p); });
      }

      function percentile(value: number | null | undefined, list: (number|null|undefined)[]) {
        const arr = list.map((x) => Number(x)).filter((x) => Number.isFinite(x)) as number[];
        if (value == null || !Number.isFinite(value) || arr.length === 0) return null;
        const rank = arr.filter((x) => x <= (value as number)).length;
        return Math.round((rank / arr.length) * 100);
      }

      const normVal = percentile(valuation, peerScores.map(p => p?.valuation));
      const normGro = percentile(growth, peerScores.map(p => p?.growth));
      const normQua = percentile(quality, peerScores.map(p => p?.quality));
      const normMom = percentile(momentum, peerScores.map(p => p?.momentum));
      const normInc = percentile(income, peerScores.map(p => p?.income));
      const normArr = [normVal, normGro, normQua, normMom, normInc].filter((x) => x != null) as number[];
      const overallNorm = normArr.length ? Math.round(normArr.reduce((a, b) => a + b, 0) / normArr.length) : null;

      result.normalized = {
        peersCount: peerScores.length,
        overall: overallNorm,
        factors: {
          valuation: normVal,
          growth: normGro,
          quality: normQua,
          momentum: normMom,
          income: normInc
        }
      };
    }

    // 可选乐观校准：对 normalized 优先、否则 absolute 做轻度上调
    if (calibrate === 'optimistic') {
      const baseFactors = (result.normalized?.factors || result.factors) as any;
      const baseOverall = (result.normalized?.overall ?? result.overall) as number | null;
      const boosted = {
        valuation: boost(baseFactors?.valuation),
        growth: boost(baseFactors?.growth),
        quality: boost(baseFactors?.quality),
        momentum: boost(baseFactors?.momentum),
        income: boost(baseFactors?.income)
      };
      const overB = boost(baseOverall);
      result.calibrated = {
        base: result.normalized ? 'industry' : 'absolute',
        overall: overB,
        factors: boosted
      };
    }

    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || 'internal_error' }, { status: 500 });
  }
} 