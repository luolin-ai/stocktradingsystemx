import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamFinancialsSummary } from '@/backend/integrations/financials';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol') || 'AAPL';
  const result = await fetchUpstreamFinancialsSummary(symbol);
  return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 