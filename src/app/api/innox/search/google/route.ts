import { NextRequest, NextResponse } from 'next/server';
import { getTavilyClient } from '../../../../../../backend/tools/tavily/client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawQ = (searchParams.get('q') || '').trim();
    const rawNum = searchParams.get('num') || '5';
    const rawStart = searchParams.get('start') || '1';
    const rawDateRestrict = (searchParams.get('dateRestrict') || '').trim();
    const rawC2 = (searchParams.get('c2coff') || '').trim();
    const rawTimeout = searchParams.get('timeoutMs') || '15000';

    if (!rawQ) {
      return NextResponse.json({ success: false, error: '缺少 q 参数' }, { status: 400 });
    }

    // 规范化处理（与旧参数保持兼容，但 Tavily 的选项更简化）
    const numVal = Math.max(1, Math.min(10, Number.isFinite(Number(rawNum)) ? Number(rawNum) : 5));
    const timeoutMs = Math.max(1000, Number.isFinite(Number(rawTimeout)) ? Number(rawTimeout) : 15000);
    // 将 dateRestrict(d7/m1/y1) 粗略映射为 timeRange（单位粒度，不含具体数字）
    let timeRange: string | undefined;
    const m = rawDateRestrict.match(/^([dmy])/i);
    if (m) {
      const unit = m[1].toLowerCase();
      timeRange = unit === 'd' ? 'day' : unit === 'm' ? 'month' : 'year';
    }

    const client = getTavilyClient();
    const res = await client.search(rawQ, {
      maxResults: numVal,
      timeRange,
      timeout: Math.round(timeoutMs / 1000)
    } as any);

    // 适配旧响应：items = [{ title, link, snippet }]
    const items = Array.isArray((res as any)?.results)
      ? (res as any).results.map((r: any) => ({ title: r.title, link: r.url, snippet: r.content }))
      : [];

    return NextResponse.json({ success: true, data: { q: rawQ, items } });
  } catch (error: any) {
    console.error('Tavily search API error:', error);
    return NextResponse.json({ success: false, error: String(error?.message || error) }, { status: 500 });
  }
} 