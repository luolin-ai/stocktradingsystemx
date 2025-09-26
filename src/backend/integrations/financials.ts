import { normalizeToUpstreamSymbol } from '@/backend/integrations/overview';

export interface FinancialsSummaryResponse {
  success: boolean;
  data?: any;
  raw?: any;
  error?: string;
}

const UPSTREAM_BASE = 'http://47.237.162.225:8000';

export async function fetchUpstreamFinancialsSummary(symbol: string): Promise<FinancialsSummaryResponse> {
  try {
    const upstreamSymbol = normalizeToUpstreamSymbol(symbol);
    const url = `${UPSTREAM_BASE}/financials/summary?symbol=${encodeURIComponent(upstreamSymbol)}`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return { success: false, error: `Upstream error ${res.status}` };
    const raw = await res.json();
    return { success: true, data: raw, raw };
  } catch (e: any) {
    return { success: false, error: e?.message || 'Unknown error' };
  }
}

export interface FinancialsTimeseriesResponse {
  success: boolean;
  data?: any;
  raw?: any;
  error?: string;
}

export async function fetchUpstreamFinancialsTimeseries(params: { symbol: string; types: string; start?: string; market?: string; }): Promise<FinancialsTimeseriesResponse> {
  try {
    const upstreamSymbol = normalizeToUpstreamSymbol(params.symbol);
    const search = new URLSearchParams();
    search.set('symbol', upstreamSymbol);
    search.set('types', params.types);
    if (params.start) search.set('start', params.start);
    if (params.market) search.set('market', params.market);
    const url = `${UPSTREAM_BASE}/financials/timeseries?${search.toString()}`;
    const res = await fetch(url, { next: { revalidate: 30 } });
    if (!res.ok) return { success: false, error: `Upstream error ${res.status}` };
    const raw = await res.json();
    return { success: true, data: raw, raw };
  } catch (e: any) {
    return { success: false, error: e?.message || 'Unknown error' };
  }
}

export interface FinancialsValuationResponse {
  success: boolean;
  data?: any;
  raw?: any;
  error?: string;
}

export async function fetchUpstreamFinancialsValuation(params: { symbol: string; start?: string; market?: string; }): Promise<FinancialsValuationResponse> {
  try {
    const upstreamSymbol = normalizeToUpstreamSymbol(params.symbol);
    const search = new URLSearchParams();
    search.set('symbol', upstreamSymbol);
    if (params.start) search.set('start', params.start);
    if (params.market) search.set('market', params.market);
    const url = `${UPSTREAM_BASE}/financials/valuation?${search.toString()}`;
    const res = await fetch(url, { next: { revalidate: 30 } });
    if (!res.ok) return { success: false, error: `Upstream error ${res.status}` };
    const raw = await res.json();
    return { success: true, data: raw, raw };
  } catch (e: any) {
    return { success: false, error: e?.message || 'Unknown error' };
  }
} 