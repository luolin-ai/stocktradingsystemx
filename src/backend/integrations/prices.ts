import { normalizeToUpstreamSymbol } from '@/backend/integrations/overview';

export interface PriceCandle {
	time: number; // seconds epoch
	open: number;
	high: number;
	low: number;
	close: number;
	volume?: number | null;
	adjclose?: number | null;
}

export interface PriceRangeResponse {
	success: boolean;
	data?: {
		symbol: string;
		range: string;
		interval: string;
		market?: string;
		candles: PriceCandle[];
		meta?: any;
	};
	raw?: any;
	error?: string;
}

const UPSTREAM_BASE = 'http://47.237.162.225:8000';

export async function fetchUpstreamPriceRange(params: {
	symbol: string;
	range?: string;
	interval?: string;
	market?: string;
	includeMeta?: boolean;
}): Promise<PriceRangeResponse> {
	try {
		const upstreamSymbol = normalizeToUpstreamSymbol(params.symbol);
		const range = params.range || 'max';
		const interval = params.interval || '1d';
		const includeMeta = params.includeMeta !== false; // default true
		const search = new URLSearchParams();
		search.set('symbol', upstreamSymbol);
		search.set('range', range);
		search.set('interval', interval);
		if (params.market) search.set('market', params.market);
		search.set('include_meta', includeMeta ? 'true' : 'false');
		const url = `${UPSTREAM_BASE}/prices/range?${search.toString()}`;
		const res = await fetch(url, { next: { revalidate: 60 } });
		if (!res.ok) return { success: false, error: `Upstream error ${res.status}` };
		const raw = await res.json();
		const rows: any[] = Array.isArray(raw?.data) ? raw.data : [];
		const candles: PriceCandle[] = rows.map((r) => ({
			time: Number(r?.timestamp) || 0,
			open: Number(r?.open ?? 0),
			high: Number(r?.high ?? 0),
			low: Number(r?.low ?? 0),
			close: Number(r?.close ?? 0),
			volume: r?.volume != null ? Number(r.volume) : null,
			adjclose: r?.adjclose != null ? Number(r.adjclose) : null,
		})).filter((c) => c.time > 0);
		return {
			success: true,
			data: {
				symbol: raw?.symbol || upstreamSymbol,
				range: raw?.range || range,
				interval: raw?.interval || interval,
				market: raw?.meta?.fullExchangeName || raw?.meta?.exchangeName || undefined,
				candles,
				meta: raw?.meta,
			},
			raw,
		};
	} catch (err: any) {
		return { success: false, error: err?.message || 'Unknown error' };
	}
} 