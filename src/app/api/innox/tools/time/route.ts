import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const tz = (searchParams.get('tz') || '').trim(); // e.g. Asia/Hong_Kong, America/New_York
		const locale = (searchParams.get('locale') || '').trim() || 'zh-Hant-HK';
		const now = new Date();

		const iso = now.toISOString();
		const epochMs = now.getTime();
		const epochSec = Math.floor(epochMs / 1000);
		let localeString = now.toLocaleString(locale || undefined as any, tz ? { timeZone: tz } as any : undefined);

		// 补充分段字段
		const y = now.getUTCFullYear();
		const m = now.getUTCMonth() + 1;
		const d = now.getUTCDate();
		const hh = now.getUTCHours();
		const mm = now.getUTCMinutes();
		const ss = now.getUTCSeconds();

		return NextResponse.json({
			success: true,
			data: {
				iso,
				epochMs,
				epochSec,
				localeString,
				utc: { year: y, month: m, day: d, hour: hh, minute: mm, second: ss },
				timezone: tz || 'system',
				locale: locale || 'system'
			}
		});
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
} 