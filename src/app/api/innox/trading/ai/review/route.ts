import { NextRequest, NextResponse } from 'next/server';
import { requireUserId } from '@/../backend/auth/verify';
import { connectDB } from '@/../backend/common/database';
import { TradingImport } from '@/../backend/models/TradingImport';
import { analyzeStatement, type ConvertResponse } from '@/utils/trading/statement-analytics';
import { runLLMPlain } from '@/../backend/services/LLMService';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const reqId = Math.random().toString(36).slice(2, 8);
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const { searchParams } = new URL(req.url);
    const importId = String(searchParams.get('importId') || '').trim();
    if (!importId) {
      return NextResponse.json({ success: false, error: 'missing importId', reqId }, { status: 400 });
    }
    const doc = await (TradingImport as any).findOne({ userId, importId }).lean();
    if (!doc) return NextResponse.json({ success: false, error: 'not found', reqId }, { status: 404 });
    const content = (doc as any)?.aiReview?.content || '';
    return NextResponse.json({ success: true, reqId, importId, content });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
}

export async function POST(req: NextRequest) {
  const reqId = Math.random().toString(36).slice(2, 8);
  try {
    const userId = await requireUserId(req);
    await connectDB();
    const body = await req.json().catch(() => ({}));
    const importId = String(body?.importId || '').trim();
    const clear = Boolean(body?.clear);
    if (!importId) {
      return NextResponse.json({ success: false, error: 'missing importId', reqId }, { status: 400 });
    }

    // 允許清空歷史 AI 點評
    if (clear) {
      try {
        await (TradingImport as any).updateOne({ userId, importId }, { $unset: { aiReview: 1 } });
      } catch {}
      return NextResponse.json({ success: true, cleared: true, reqId, importId });
    }

    const doc = await (TradingImport as any).findOne({ userId, importId }).lean();
    if (!doc) return NextResponse.json({ success: false, error: 'not found' }, { status: 404 });

    const payload: ConvertResponse | undefined = (doc as any)?.payload;
    if (!payload?.trades?.rows?.length) {
      return NextResponse.json({ success: false, error: 'no trades in payload' }, { status: 400 });
    }

    const analysis = (doc as any)?.analysis || analyzeStatement(payload);
    const stats = analysis?.stats || {};

    const brief = [
      `账户: ${payload?.account?.name || ''} (${payload?.account?.accountNumber || ''})`,
      `期间: ${payload?.statement?.period || ''}, 货币: ${payload?.account?.baseCurrency || ''}`,
      `成交条数: ${payload?.trades?.rows?.length || 0}, 已平仓笔数: ${stats?.totalTrades || 0}, 胜率: ${typeof stats?.winRate==='number' ? (stats.winRate*100).toFixed(1)+'%' : '-'}`,
      `净盈亏(USD): ${typeof stats?.pnlUSD==='number' ? stats.pnlUSD.toFixed(2) : '-'}, 手续费(USD): ${typeof stats?.totalFees==='number' ? stats.totalFees.toFixed(2) : '-'}`,
    ].filter(Boolean).join('\n');

    // 專業版提示詞（交易診斷版）
    const prompt = [
      '你是資深量化交易教練與風控專家，擅長從小樣本中識別風險與機會。根據以下【賬戶交易摘要】，請輸出一份**專業、可執行的 AI 交易診斷報告**，協助交易者優化策略與風控。',
      '',
      '【賬戶交易摘要】',
      brief,
      '',
      '【輸出格式（必須使用 Markdown，禁止使用程式碼區塊）】',
      '- **總體結論**：一句話總結交易表現，含核心指標，如：勝率（win rate）、單筆期望值（E 值）、費用佔比或明顯偏離預期的盈虧現象。',
      '',
      '- **關鍵觀察（5-8 條）**：',
      '  - 每點應對應具體數據或公式計算（例如單筆期望 E=勝率*均盈 - 敗率*均虧）。',
      '  - 至少涵蓋以下面向：',
      '    1. 盈虧結構：總獲利 vs 總虧損，平均盈虧金額，是否集中於少數交易。',
      '    2. 勝率 vs 賠率：如勝率低但平均盈虧偏高，需提示策略風格（如逆勢或長期佈局）。',
      '    3. 單筆期望值（E 值）：是否為正數，是否具有穩定性，對應策略壽命。',
      '    4. 費用佔毛利比例：如超過 20-30%，需提示手續費侵蝕或交易過度問題。',
      '    5. 持倉週期與頻率：從交易筆數與時間區間推估節奏是否合理（如過於密集）。',
      '    6. 樣本風險：如樣本量 < 10，需提示報告僅供參考，並建議累積更多樣本。',
      '    7. 集中度風險：是否過度集中在單一標的或策略（如重倉或單日操作占比高）。',
      '    8. 滑點/執行風險：若開平倉價格差異大，應評估交易時機與流動性問題。',
      '',
      '- **可執行優化建議（3-6 條）**：',
      '  - 每條建議應具體可行，例如：「將單筆最大虧損控制在資產 2% 以下」、「止損設為 5%，止盈設定為盈虧比 2:1」、「避免持倉時間過短以降低手續費比例」等。',
      '  - 可結合如下方向提出具體建議：止損/止盈設計、手續費控管、持倉時間限制、分散化配置、交易紀律追蹤等。',
      '',
      '【寫作規範】',
      '- 使用繁體中文，條列式與短句為主，禁止贅詞與空泛評論。',
      '- 全文不少於 800 字；在有據可依前提下給出足夠細節與量化描述，避免為湊字而重複。',
      '- 盡可能以數據為依據進行推論；資料不足時須明確註明「資料不足」。',
      '- 若樣本量低（如 < 10 筆）或費用占比偏高，須在觀察中標示風險提示。',
      '- 僅輸出報告內容本身，不包含前言、說明、道歉等語句。'
    ].join('\n');

    const content = await runLLMPlain(prompt);

    // 覆盖保存点评
    try {
      await (TradingImport as any).updateOne({ userId, importId }, { $set: { aiReview: { content, createdAt: new Date() } } });
    } catch {}

    return NextResponse.json({ success: true, reqId, content, importId });
  } catch (e: any) {
    const msg = String(e?.message || e);
    const status = msg === 'Unauthorized' ? 401 : 500;
    return NextResponse.json({ success: false, error: msg, reqId }, { status });
  }
} 