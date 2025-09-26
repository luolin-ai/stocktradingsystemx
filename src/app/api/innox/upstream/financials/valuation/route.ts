import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamFinancialsValuation } from '@/backend/integrations/financials';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol') || 'AAPL';
  const start = searchParams.get('start') || undefined;
  const market = searchParams.get('market') || undefined;
  const result = await fetchUpstreamFinancialsValuation({ symbol, start, market });
  return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 