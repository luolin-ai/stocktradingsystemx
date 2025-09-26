import { fetchDCFModel } from './dcfModel';

export async function fetchDCFQuick(symbol: string, origin?: string) {
	const years = 5;
	const toArr = (v:number)=> new Array(years).fill(v).map((x)=> Number(x.toFixed(6)));
	const mkt = symbol.toUpperCase().endsWith('.HK') ? 'hk' : 'us';
	const data = await fetchDCFModel({ symbol, market: mkt as any, freq: 'annual' as any, years, ebitdaMarginSchedule: toArr(0.2), daToRevenueSchedule: toArr(0.04), capexToRevenueSchedule: toArr(0.05), nwcToRevenueSchedule: toArr(0.02), taxMode: 'effective' as any, terminalMethod: 'perpetuity' as any, terminalGrowth: 0.02 });
	return { success: true, data };
} 