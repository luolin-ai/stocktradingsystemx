import { NextRequest, NextResponse } from 'next/server';
import { fetchUpstreamOverview } from '@/backend/integrations/overview';

export async function GET(req: NextRequest) {
	const { searchParams } = new URL(req.url);
	const symbol = searchParams.get('symbol') || 'AAPL';
	const modulesParam = searchParams.get('modules') || 'price,summaryProfile,assetProfile';
	const modules = modulesParam.split(',').map(s => s.trim()).filter(Boolean);
	const result = await fetchUpstreamOverview(symbol, modules);
	return NextResponse.json(result, { status: result.success ? 200 : 502 });
} 