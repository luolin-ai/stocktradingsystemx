import { NextRequest, NextResponse } from 'next/server';
import { Converter } from 'opencc-js';

export const dynamic = 'force-dynamic';

// 可在部署环境中配置，自定义金十接口主机（含子域名）
const JIN10_API_HOST = process.env.JIN10_API_HOST || 'e0430d16720e4211b5e072c26205c890.z3c.jin10.com';
const JIN10_REFERER = 'https://rili.jin10.com/';
const JIN10_APP_ID = process.env.JIN10_APP_ID || 'sKKYe29sFuJaeOCJ';
const JIN10_VERSION = process.env.JIN10_VERSION || '2.0';

const toHK = Converter({ from: 'cn', to: 'hk' });

type NormalizedEvent = {
	id?: string | number | null;
	date: string;               // YYYY-MM-DD
	time?: string | null;        // HH:mm 或 ISO
	country?: string | null;
	importance?: number | null;  // 0-3/5 星等
	title: string;               // 繁體
	previous?: string | number | null;
	consensus?: string | number | null;
	actual?: string | number | null;
	effect?: string | null;      // 利多/利空/影響
	source?: string | null;
	icon?: string | null;        // 國旗
	status?: string | null;      // 待定/...
	unit?: string | null;     // 單位
	period?: string | null;   // 統計期間（如 至8月29日/7月）
	raw?: any;                   // 原始片段（可選）
};

function pick<T = any>(obj: any, keys: string[]): T | undefined {
	for (const k of keys) {
		const v = obj?.[k];
		if (v !== undefined && v !== null) return v as T;
	}
	return undefined;
}

function toNumberLike(v: any): number | string | null {
	if (v === undefined || v === null) return null;
	const n = Number(String(v).replace(/[,\s]/g, ''));
	return Number.isFinite(n) ? n : String(v);
}

function normalizeItem(item: any, date: string): NormalizedEvent {
	const id = pick<string | number>(item, ['id', 'event_id', 'eid']) ?? null;
	let time = pick<string>(item, ['time', 'pub_time', 'datetime', 'dateTime', 'pubTime']) ?? null;
	const eventTimeStr = pick<string>(item, ['event_time']);
	const eventTimeUnix = pick<number>(item, ['event_time_unix']);
	if (!time) {
		if (typeof eventTimeStr === 'string' && eventTimeStr.includes(' ')) {
			const t = eventTimeStr.split(' ')[1];
			time = t && t !== '00:00' ? t : null;
		} else if (typeof eventTimeUnix === 'number' && Number.isFinite(eventTimeUnix)) {
			try {
				const d = new Date(eventTimeUnix * 1000);
				const hh = String(d.getHours()).padStart(2, '0');
				const mm = String(d.getMinutes()).padStart(2, '0');
				time = `${hh}:${mm}`;
			} catch {}
		}
	}
	let country = pick<string>(item, ['country', 'country_code', 'state', 'region']) ?? null;
	const importance = pick<number>(item, ['importance', 'importance_level', 'star', 'level']) ?? null;
	let titleRaw = pick<string>(item, ['title', 'name', 'text', 'indicator', 'event_content', 'indicator_name', 'festival']) || '';
	if (!titleRaw || String(titleRaw).trim() === '') {
		// 再兜底一次
		titleRaw = pick<string>(item, ['event_content', 'indicator_name', 'festival']) || '';
	}
	const previous = toNumberLike(pick(item, ['previous', 'prior', 'prev', 'previous_value', 'previous_text', 'prev_value']));
	const consensus = toNumberLike(pick(item, ['consensus', 'forecast', 'expected', 'estimate', 'consensus_text', 'forecast_value']));
	let actual = toNumberLike(pick(item, ['actual', 'value', 'result', 'actual_value', 'value_text', 'result_text', 'pubbed', 'pub_value', 'released']));
	const effect = pick<string>(item, ['effect', 'impact', 'bias']) ?? null;
	const source = pick<string>(item, ['source', 'provider']) ?? null;
	const icon = pick<string>(item, ['flag_url_2x', 'flag_url']) || null;
	const timeStatus = pick<string>(item, ['time_status']) || null;
	const unit = pick<string>(item, ['unit']) || null;
	let period = pick<string>(item, ['time_period', 'full_time_period']) || null;
	// 假期來源字段
	if (!period) period = pick<string>(item, ['arrangement', 'arrange_detail']);
	const market = pick<string>(item, ['market']);
	if (!country && market) country = market;

	const status = timeStatus ? (timeStatus.includes('待定') ? '待定' : toHK(timeStatus)) : (time ? null : '待定');

	return {
		id,
		date,
		time,
		country: country ? toHK(country) : null,
		importance: typeof importance === 'number' ? importance : (importance ? Number(importance) || null : null),
		title: toHK(String(titleRaw || '')),
		previous,
		consensus,
		actual,
		effect: effect ? toHK(effect) : null,
		source: source ? toHK(source) : null,
		icon: icon || null,
		status,
		unit: unit ? toHK(unit) : null,
		period: period ? toHK(period) : null,
		raw: item,
	};
}

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const date = (searchParams.get('date') || '').trim();
		const category = (searchParams.get('category') || 'cj').trim();
		const withRaw = searchParams.get('raw') === '1';
		const type = (searchParams.get('type') || 'event').trim(); // event | data

		if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
			return NextResponse.json({ success: false, error: 'invalid date, expect YYYY-MM-DD' }, { status: 400 });
		}

		const path = type === 'data' ? 'get/data' : type === 'holiday' ? 'get/holiday' : 'get/event';
		const url = `https://${JIN10_API_HOST}/${path}?date=${encodeURIComponent(date)}&category=${encodeURIComponent(category)}`;

		const r = await fetch(url, {
			method: 'GET',
			headers: {
				'Accept': 'application/json, text/plain, */*',
				'User-Agent': 'Mozilla/5.0',
				'Origin': JIN10_REFERER.replace(/\/$/, ''),
				'Referer': JIN10_REFERER,
				'X-App-Id': JIN10_APP_ID,
				'X-Version': JIN10_VERSION,
			},
		});

		if (!r.ok) {
			return NextResponse.json({ success: false, error: `upstream ${r.status}` }, { status: 502 });
		}

		const data = await r.json().catch(() => ({}));

		const list = Array.isArray((data as any)?.data)
			? (data as any).data
			: Array.isArray((data as any)?.items)
			? (data as any).items
			: Array.isArray((data as any)?.list)
			? (data as any).list
			: [];

		const items: NormalizedEvent[] = list.map((it: any) => normalizeItem(it, date));

		return NextResponse.json(
			{
				success: true,
				date,
				count: items.length,
				items: withRaw ? items : items.map(({ raw, ...rest }) => rest),
				_upstream: { host: JIN10_API_HOST, type },
			},
			{ headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } }
		);
	} catch (err: any) {
		return NextResponse.json({ success: false, error: String(err?.message || err) }, { status: 500 });
	}
} 