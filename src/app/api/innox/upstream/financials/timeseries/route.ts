import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamFinancialsTimeseries } from '@/backend/integrations/financials';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol') || 'AAPL';
  const types = searchParams.get('types') || 'quarterlyMarketCap,trailingMarketCap';
  const start = searchParams.get('start') || undefined;
  const market = searchParams.get('market') || undefined;
  const result = await fetchUpstreamFinancialsTimeseries({ symbol, types, start, market });
  return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 