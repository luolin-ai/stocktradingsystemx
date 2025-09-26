/* Upstream financial overview integration
 * Source: http://47.237.162.225:8000/overview?symbol=amd&modules=price,summaryProfile,assetProfile
 */

export interface OverviewModules {
	price?: any;
	summaryProfile?: any;
	assetProfile?: any;
}

export interface OverviewResponse {
	success: boolean;
	data?: {
		symbol: string;
		modules: string[];
		company?: {
			shortName?: string;
			longName?: string;
			exchange?: string;
			exchangeName?: string;
			currency?: string;
			currencySymbol?: string;
		};
		price?: any;
		profile?: {
			industry?: string;
			sector?: string;
			website?: string;
			address1?: string;
			address2?: string;
			city?: string;
			state?: string;
			zip?: string;
			country?: string;
			phone?: string;
			longBusinessSummary?: string;
			fullTimeEmployees?: number;
		};
	};
	raw?: any;
	error?: string;
}

const UPSTREAM_BASE = 'http://47.237.162.225:8000';

export function normalizeToUpstreamSymbol(input: string): string {
	const s = String(input || '').trim();
	// HK: allow forms like 0700:HK, 0700.HK, HK:0700, digits; Upstream expects digits only (e.g. 700)
	const mHK1 = s.match(/^(\d{1,6})(?:[\.:]?HK)?$/i);
	if (mHK1) {
		// Strip leading zeros to be safe; upstream example uses 700
		const digits = mHK1[1].replace(/^0+/, '') || '0';
		return digits;
	}
	const mHK2 = s.match(/^HK[:\.]?(\d{1,6})$/i);
	if (mHK2) {
		return mHK2[1].replace(/^0+/, '') || '0';
	}
	// US tickers: use lowercase per upstream example (amd)
	return s.toLowerCase();
}

export async function fetchUpstreamOverview(symbol: string, modules: string[]): Promise<OverviewResponse> {
	try {
		const upstreamSymbol = normalizeToUpstreamSymbol(symbol);
		const mods = (modules && modules.length) ? modules : ['price', 'summaryProfile', 'assetProfile'];
		const url = `${UPSTREAM_BASE}/overview?symbol=${encodeURIComponent(upstreamSymbol)}&modules=${encodeURIComponent(mods.join(','))}`;
		const res = await fetch(url, { next: { revalidate: 30 } });
		if (!res.ok) {
			return { success: false, error: `Upstream error ${res.status}` };
		}
		const raw = await res.json();
		const first = Array.isArray(raw?.result) ? raw.result[0] : undefined;
		const price = first?.price || undefined;
		const asset = first?.assetProfile || undefined;
		const summary = first?.summaryProfile || undefined;
		const company = price ? {
			shortName: price.shortName,
			longName: price.longName,
			exchange: price.exchange,
			exchangeName: price.exchangeName,
			currency: price.currency,
			currencySymbol: price.currencySymbol,
		} : undefined;
		const profile = (asset || summary) ? {
			industry: asset?.industry || summary?.industry,
			sector: asset?.sector || summary?.sector,
			website: asset?.website || summary?.website,
			address1: asset?.address1,
			address2: asset?.address2,
			city: asset?.city,
			state: asset?.state,
			zip: asset?.zip,
			country: asset?.country,
			phone: asset?.phone,
			longBusinessSummary: asset?.longBusinessSummary || summary?.longBusinessSummary,
			fullTimeEmployees: asset?.fullTimeEmployees || summary?.fullTimeEmployees,
		} : undefined;
		return {
			success: true,
			data: {
				symbol: raw?.symbol || symbol,
				modules: raw?.modules || mods,
				company,
				price,
				profile,
			},
			raw,
		};
	} catch (err: any) {
		return { success: false, error: err?.message || 'Unknown error' };
	}
} 