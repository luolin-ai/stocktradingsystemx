import { StructuredTool } from '@langchain/core/tools';
import { z } from 'zod';

export interface DCFModelParams {
	symbol: string;
	market?: 'hk' | 'us' | 'cn' | 'jp' | 'tw';
	freq?: 'annual' | 'quarterly';
	years: number;
	ebitdaMarginSchedule: number[];
	daToRevenueSchedule: number[];
	capexToRevenueSchedule: number[];
	nwcToRevenueSchedule: number[];
	taxMode?: 'effective' | 'statutory';
	terminalMethod?: 'perpetuity' | 'exit';
	terminalGrowth: number;
}

function toCsv(arr: number[]): string { return (arr || []).map((v)=> Number(v)).join(','); }

export async function fetchDCFModel(params: DCFModelParams): Promise<any> {
	const base = 'http://47.237.162.225:8000/valuation/dcf/model';
	const sp = new URLSearchParams();
	sp.set('symbol', params.symbol);
	sp.set('market', params.market || 'hk');
	sp.set('freq', params.freq || 'annual');
	sp.set('years', String(params.years));
	sp.set('ebitdaMarginSchedule', toCsv(params.ebitdaMarginSchedule));
	sp.set('daToRevenueSchedule', toCsv(params.daToRevenueSchedule));
	sp.set('capexToRevenueSchedule', toCsv(params.capexToRevenueSchedule));
	sp.set('nwcToRevenueSchedule', toCsv(params.nwcToRevenueSchedule));
	sp.set('taxMode', params.taxMode || 'effective');
	sp.set('terminalMethod', params.terminalMethod || 'perpetuity');
	sp.set('terminalGrowth', String(Number(params.terminalGrowth)));
	const url = `${base}?${sp.toString()}`;
	const r = await fetch(url, { headers: { accept: 'application/json' } as any } as any);
	if (!r.ok) throw new Error(`DCFModel upstream error ${r.status}`);
	return r.json();
}

export class DCFModelTool extends StructuredTool {
	name = 'dcf_model';
	description = 'Call local valuation/dcf/model with schedules to compute DCF projections and valuation.';
	schema = z.object({
		symbol: z.string(),
		market: (z.string() as any).optional(),
		freq: (z.string() as any).optional(),
		years: z.number().int().min(1).max(15),
		ebitdaMarginSchedule: z.array(z.number()),
		daToRevenueSchedule: z.array(z.number()),
		capexToRevenueSchedule: z.array(z.number()),
		nwcToRevenueSchedule: z.array(z.number()),
		taxMode: (z.string() as any).optional(),
		terminalMethod: (z.string() as any).optional(),
		terminalGrowth: z.number()
	});
	async _call(arg: z.infer<this['schema']>): Promise<string> {
		const data = await fetchDCFModel(arg as any);
		return JSON.stringify(data);
	}
} 