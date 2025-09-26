import { normalizeToUpstreamSymbol } from '@/backend/integrations/overview';

export interface FundamentalsCashflowFullResponse {
	success: boolean;
	data?: any;
	raw?: any;
	error?: string;
}

const UPSTREAM_BASE = 'http://47.237.162.225:8000';

export async function fetchUpstreamFundamentalsCashflowFull(params: {
	symbol: string;
	market?: string;
	type?: string; // comma-separated metrics; upstream param name is `type`
	period1?: string;
	period2?: string;
	merge?: string; // 'true' | 'false'
	padTimeSeries?: string; // 'true' | 'false'
}): Promise<FundamentalsCashflowFullResponse> {
	try {
		const upstreamSymbol = normalizeToUpstreamSymbol(params.symbol);
		const search = new URLSearchParams();
		search.set('symbol', upstreamSymbol);
		if (params.market) search.set('market', params.market);
		if (params.type) search.set('type', params.type);
		if (params.period1) search.set('period1', params.period1);
		if (params.period2) search.set('period2', params.period2);
		if (params.merge) search.set('merge', params.merge);
		if (params.padTimeSeries) search.set('padTimeSeries', params.padTimeSeries);
		const url = `${UPSTREAM_BASE}/fundamentals/timeseries/v1/cashflow_full?${search.toString()}`;
		const res = await fetch(url, { next: { revalidate: 30 } });
		if (!res.ok) return { success: false, error: `Upstream error ${res.status}` };
		const raw = await res.json();
		return { success: true, data: raw, raw };
	} catch (e: any) {
		return { success: false, error: e?.message || 'Unknown error' };
	}
} 