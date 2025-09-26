import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamPriceRange } from '@/backend/integrations/prices';

export async function GET(req: NextRequest) {
	const { searchParams } = new URL(req.url);
	const symbol = searchParams.get('symbol') || 'AAPL';
	const range = searchParams.get('range') || 'max';
	const interval = searchParams.get('interval') || '1d';
	const market = searchParams.get('market') || undefined;
	const includeMeta = (searchParams.get('include_meta') ?? 'true') !== 'false';
	const result = await fetchUpstreamPriceRange({ symbol, range, interval, market, includeMeta });
	return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 