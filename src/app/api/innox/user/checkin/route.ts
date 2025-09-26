import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { withDatabase } from '../../../../../../backend/middleware/database';
import Checkin from '../../../../../../backend/models/Checkin';

const JWT_SECRET_FALLBACK = 'your-secret-key';

function getTokenFromReq(req: NextRequest): string | null {
	const h = req.headers.get('authorization') || '';
	if (/^bearer\s+/i.test(h)) return h.replace(/^bearer\s+/i, '').trim();
	const cookie = req.cookies.get('auth-token')?.value;
	return cookie || null;
}

function getTodayKey(offsetMinutes = 8 * 60): string {
	const now = new Date();
	const ms = now.getTime() + offsetMinutes * 60 * 1000;
	const d = new Date(ms);
	const y = d.getUTCFullYear();
	const m = String(d.getUTCMonth() + 1).padStart(2, '0');
	const day = String(d.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

function getYesterdayKey(offsetMinutes = 8 * 60): string {
	const now = new Date();
	const ms = now.getTime() + offsetMinutes * 60 * 1000 - 24 * 60 * 60 * 1000;
	const d = new Date(ms);
	const y = d.getUTCFullYear();
	const m = String(d.getUTCMonth() + 1).padStart(2, '0');
	const day = String(d.getUTCDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

async function handlerGET(req: NextRequest) {
	try {
		const token = getTokenFromReq(req);
		if (!token) return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
		const decoded: any = jwt.verify(token, process.env.JWT_SECRET || JWT_SECRET_FALLBACK);
		const uid = String(decoded?.userId || decoded?.id || '');
		if (!uid) return NextResponse.json({ success: false, error: '无效令牌' }, { status: 401 });
		let rec = await Checkin.findOne({ userId: uid });
		if (!rec) rec = await Checkin.create({ userId: uid, streak: 0, points: 0, history: [] });
		const todayKey = getTodayKey();
		const checkedToday = rec.lastDateKey === todayKey || rec.history.some(h => h.dateKey === todayKey);
		return NextResponse.json({ success: true, data: { streak: rec.streak, points: rec.points, lastDateKey: rec.lastDateKey || null, checkedToday } });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
}

async function handlerPOST(req: NextRequest) {
	try {
		const token = getTokenFromReq(req);
		if (!token) return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
		const decoded: any = jwt.verify(token, process.env.JWT_SECRET || JWT_SECRET_FALLBACK);
		const uid = String(decoded?.userId || decoded?.id || '');
		if (!uid) return NextResponse.json({ success: false, error: '无效令牌' }, { status: 401 });
		let rec = await Checkin.findOne({ userId: uid });
		if (!rec) rec = await Checkin.create({ userId: uid, streak: 0, points: 0, history: [] });
		const todayKey = getTodayKey();
		if (rec.lastDateKey === todayKey || rec.history.some(h => h.dateKey === todayKey)) {
			return NextResponse.json({ success: true, data: { streak: rec.streak, points: rec.points, lastDateKey: rec.lastDateKey, checkedToday: true } });
		}
		const yesterdayKey = getYesterdayKey();
		const newStreak = rec.lastDateKey === yesterdayKey ? (rec.streak + 1) : 1;
		const basePoints = 10;
		const bonus = (newStreak % 7 === 0) ? 20 : 0;
		const gain = basePoints + bonus;
		rec.streak = newStreak;
		rec.points = (rec.points || 0) + gain;
		rec.lastDateKey = todayKey;
		rec.history.push({ dateKey: todayKey, points: gain, ts: new Date() });
		await rec.save();
		return NextResponse.json({ success: true, data: { streak: rec.streak, points: rec.points, lastDateKey: rec.lastDateKey, checkedToday: true, gain, bonus } });
	} catch (e: any) {
		return NextResponse.json({ success: false, error: String(e?.message || e) }, { status: 500 });
	}
}

export const GET = withDatabase()(handlerGET);
export const POST = withDatabase()(handlerPOST); 