import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamFundamentalsCashflowFull } from '@/backend/integrations/fundamentals';

export async function GET(req: NextRequest) {
	const { searchParams } = new URL(req.url);
	const symbol = searchParams.get('symbol') || '0700:HK';
	const market = searchParams.get('market') || 'hk';
	const type = searchParams.get('type') || undefined; // pass-through
	const period1 = searchParams.get('period1') || undefined;
	const period2 = searchParams.get('period2') || undefined;
	const merge = searchParams.get('merge') || undefined;
	const padTimeSeries = searchParams.get('padTimeSeries') || undefined;
	const result = await fetchUpstreamFundamentalsCashflowFull({ symbol, market, type, period1, period2, merge, padTimeSeries });
	return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 