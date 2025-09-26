import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { promises as fs } from 'fs';

interface USStockItem {
  symbol?: string;
  ticker?: string;
  code?: string;
  s?: string;
  Symbol?: string;
  name?: string;
  companyName?: string;
  n?: string;
  Name?: string;
  exchange?: string;
  exchangeCode?: string;
  ex?: string;
  Exchange?: string;
}

function pickSymbol(it: USStockItem): string | undefined {
  return it.symbol || it.ticker || it.code || it.s || (it as any).Symbol;
}
function pickName(it: USStockItem): string | undefined {
  return it.name || it.companyName || (it as any).n || (it as any).Name;
}
function pickExchange(it: USStockItem): string | undefined {
  return it.exchange || it.exchangeCode || (it as any).ex || (it as any).Exchange;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    if (!q) {
      return NextResponse.json({ success: false, error: '缺少 q' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'usstocks.json');
    const raw = await fs.readFile(filePath, 'utf-8');
    const data = JSON.parse(raw);
    const list: USStockItem[] = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []);

    const results = list
      .map((it) => ({
        symbol: pickSymbol(it)?.toUpperCase(),
        name: pickName(it) || '',
        exchange: pickExchange(it) || '',
      }))
      .filter((it) => it.symbol)
      .filter((it) =>
        it!.symbol!.toLowerCase().includes(q) ||
        (it!.name || '').toLowerCase().includes(q) ||
        (it!.exchange || '').toLowerCase().includes(q)
      )
      .slice(0, 20);

    return NextResponse.json({ success: true, data: results });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: '读取本地股票列表失败' }, { status: 500 });
  }
} 