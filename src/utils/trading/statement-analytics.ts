export interface ConvertResponse {
	account?: any;
	portfolioSummary?: Array<{ item: string; openingHKD?: number; closingHKD?: number; changeHKD?: number }>;
	referenceRates?: Record<string, number>;
	statement?: { title?: string; period?: string; preparedDate?: string };
	beginOverview?: any;
	trades?: {
		rows: Array<{
			side: string;
			code: string;
			name: string;
			market: string;
			currency: string;
			datetime: string; // YYYY/MM/DD HH:mm:ss
			settleDate: string;
			qty: number;
			price: number;
			amount: number; // 成交金额（正卖负买在示例里以 delta 表示）
			delta: number; // 现金流：买为负，卖为正
			fees?: Partial<Record<'commission'|'platform'|'settlement'|'activity'|'audit', number>>;
			subtotal?: number; // 手续费合计
			assetClass?: string; // 资产类别，如 EQUITY/OPTION/FUTURE/CASH
			instrumentType?: string; // 具体品种类型，如 EQUITY/OPTION/CASH 等
		}>;
		totals?: any;
	};
	fundsFlow?: { rows: Array<{ date: string; direction: string; type: string; currency: string; amount: number }> };
	endOverview?: any;
}

export interface OverviewStats {
	totalTrades: number;
	wins: number;
	losses: number;
	winRate: number; // 0..1
	totalFees: number;
	totalDeltaUSD: number;
	pnlUSD: number; // 卖出收入合计 + 买入支出合计（买入为负） - 费用
	largestWin: number;
	largestLoss: number;
	averageWin: number;
	averageLoss: number;
}

export interface ChartSeries {
	label: string;
	value: number;
}

export interface GroupCharts {
	byWeekday: { distribution: ChartSeries[]; performance: ChartSeries[] };
	byHour: { distribution: ChartSeries[]; performance: ChartSeries[] };
	byMonth: { distribution: ChartSeries[]; performance: ChartSeries[] };
	byDuration: { distribution: ChartSeries[]; performance: ChartSeries[] };
	fundsFlow?: { series: ChartSeries[] };
	assetsBreakdown?: { series: ChartSeries[] };
}

export function parseDateTime(s: any) {
	try {
		const str = String(s ?? '').trim();
		if (!str) return new Date(0);
		
		// 处理特殊格式：MM/DD/YYYY 美式日期
		const usDateMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?)?$/);
		if (usDateMatch) {
			const M = Number(usDateMatch[1]);
			const D = Number(usDateMatch[2]);
			const Y = Number(usDateMatch[3]);
			const h = Number(usDateMatch[4] ?? 0);
			const mi = Number(usDateMatch[5] ?? 0);
			const se = Number(usDateMatch[6] ?? 0);
			return new Date(Y, M - 1, D, h, mi, se);
		}
		
		// 优先解析常见的 YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD，可带可不带时间
		const match = str.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T](\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?)?$/);
		if (match) {
			const Y = Number(match[1]);
			const M = Number(match[2]);
			const D = Number(match[3]);
			const h = Number(match[4] ?? 0);
			const mi = Number(match[5] ?? 0);
			const se = Number(match[6] ?? 0);
			const year = Number.isFinite(Y) && Y > 0 ? Y : 1970;
			const mon = Number.isFinite(M) && M >= 1 && M <= 12 ? M : 1;
			const day = Number.isFinite(D) && D >= 1 && D <= 31 ? D : 1;
			const hh = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 0;
			const mm = Number.isFinite(mi) && mi >= 0 && mi <= 59 ? mi : 0;
			const ss = Number.isFinite(se) && se >= 0 && se <= 59 ? se : 0;
			return new Date(year, mon - 1, day, hh, mm, ss);
		}
		
		// 处理 DD-MM-YYYY 或 DD.MM.YYYY 欧式日期
		const euDateMatch = str.match(/^(\d{1,2})[-\.](\d{1,2})[-\.](\d{4})(?:[ T](\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?)?$/);
		if (euDateMatch) {
			const D = Number(euDateMatch[1]);
			const M = Number(euDateMatch[2]);
			const Y = Number(euDateMatch[3]);
			const h = Number(euDateMatch[4] ?? 0);
			const mi = Number(euDateMatch[5] ?? 0);
			const se = Number(euDateMatch[6] ?? 0);
			return new Date(Y, M - 1, D, h, mi, se);
		}
		
		// 处理简短年份格式 YY-MM-DD 或 YY/MM/DD
		const shortYearMatch = str.match(/^(\d{2})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[ T](\d{1,2})(?::(\d{1,2})(?::(\d{1,2}))?)?)?$/);
		if (shortYearMatch) {
			let Y = Number(shortYearMatch[1]);
			// 假设 50-99 是 1900年代，00-49 是 2000年代
			Y = Y >= 50 ? 1900 + Y : 2000 + Y;
			const M = Number(shortYearMatch[2]);
			const D = Number(shortYearMatch[3]);
			const h = Number(shortYearMatch[4] ?? 0);
			const mi = Number(shortYearMatch[5] ?? 0);
			const se = Number(shortYearMatch[6] ?? 0);
			return new Date(Y, M - 1, D, h, mi, se);
		}
		
		// 兼容旧格式：YYYY/MM/DD HH:mm:ss
		const [d, t] = str.split(' ');
		const [Y, M, D] = (d || '').split('/').map((v) => Number(v));
		const [h, minRaw, sec] = (t || '00:00:00').split(':').map((v) => Number(v));
		const year = Number.isFinite(Y) && Y > 0 ? Y : 1970;
		const mon = Number.isFinite(M) && M >= 1 && M <= 12 ? M : 1;
		const day = Number.isFinite(D) && D >= 1 && D <= 31 ? D : 1;
		const hh = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 0;
		const mm = Number.isFinite(minRaw) && minRaw >= 0 && minRaw <= 59 ? minRaw : 0;
		const ss = Number.isFinite(sec) && sec >= 0 && sec <= 59 ? sec : 0;
		return new Date(year, mon - 1, day, hh, mm, ss);
	} catch {
		return new Date(0);
	}
}

function sum(arr: number[]) { return arr.reduce((a, b) => a + (isFinite(b) ? b : 0), 0); }

interface MatchedLeg {
	code: string;
	openTime: Date;
	closeTime: Date;
	qty: number;
	openPrice: number;
	closePrice: number;
	fees: number; // 开+平总手续费
	pnl: number; // 净盈亏（含手续费）
	durationMinutes: number;
	closeSide?: 'Buy' | 'Sell';
}

export function fifoMatchTrades(rows: ConvertResponse['trades']['rows']) {
	// 按 code、时间排序，以 FIFO 匹配，支持 Buy→Sell（多頭）與 Sell→Buy（空頭）
	const grouped = new Map<string, any[]>();
	for (const r of rows.slice().sort((a,b)=> +parseDateTime(a?.datetime || a?.settleDate) - +parseDateTime(b?.datetime || b?.settleDate))) {
		const arr = grouped.get(r.code) || [];
		arr.push(r);
		grouped.set(r.code, arr);
	}
	const matches: MatchedLeg[] = [];
	for (const [code, legs] of grouped) {
		const openBuys: any[] = [];   // 多頭未平倉（等待賣出平倉）
		const openSells: any[] = [];  // 空頭未平倉（等待買入平倉）
		for (const leg of legs) {
			const sideStr = String(leg?.side || '');
			const isBuy = sideStr.includes('買') || sideStr.includes('买') || sideStr.toLowerCase().includes('buy');
			let qtyLeft = Number(leg?.qty || 0);
			if (qtyLeft <= 0) continue;

			// 根據方向先嘗試與對側倉位配對
			if (isBuy) {
				// 優先平空（與 openSells 配對）
				while (qtyLeft > 0 && openSells.length) {
					const s = openSells[0];
					const matched = Math.min(qtyLeft, Number(s.remaining || 0));
					qtyLeft -= matched; s.remaining = Number(s.remaining || 0) - matched;
					const openTime = parseDateTime(s?.datetime || s?.settleDate);
					const closeTime = parseDateTime(leg?.datetime || leg?.settleDate);
					const durationMinutes = Math.max(1, Math.round((+closeTime - +openTime) / 60000));
					const bSubtotal = Number(leg?.subtotal || 0); // buy leg 作為 close
					const sSubtotal = Number(s?.subtotal || 0);   // sell leg 作為 open
					const bQty = Number(leg?.qty || 1);
					const sQty = Number(s?.qty || 1);
					const fees = sSubtotal * (matched / sQty) + bSubtotal * (matched / bQty);
					const bType = String((leg as any)?.instrumentType || (leg as any)?.assetClass || '').toUpperCase();
					const sType = String((s as any)?.instrumentType || (s as any)?.assetClass || '').toUpperCase();
					const codeStr = String((leg as any)?.code || (s as any)?.code || '');
					const isOptionPair = bType === 'OPTION' || sType === 'OPTION' || /\b(\d+\.?\d*)(C|P)\b/i.test(codeStr);
					const multiplier = isOptionPair ? 100 : 1;
					// 空頭：賣開（s.openPrice）→ 買平（leg.price），盈利 = 賣價 - 買價
					const pnl = ((Number(s?.price || 0) - Number(leg?.price || 0)) * matched * multiplier) - fees;
					matches.push({ code, openTime, closeTime, qty: matched, openPrice: Number(s?.price || 0), closePrice: Number(leg?.price || 0), fees, pnl, durationMinutes, closeSide: 'Buy' });
					if (s.remaining <= 0) openSells.shift();
				}
				// 剩餘作為多頭開倉
				if (qtyLeft > 0) openBuys.push({ ...leg, remaining: qtyLeft });
			} else {
				// 賣：優先平多（與 openBuys 配對）
				while (qtyLeft > 0 && openBuys.length) {
					const b = openBuys[0];
					const matched = Math.min(qtyLeft, Number(b.remaining || 0));
					qtyLeft -= matched; b.remaining = Number(b.remaining || 0) - matched;
					const openTime = parseDateTime(b?.datetime || b?.settleDate);
					const closeTime = parseDateTime(leg?.datetime || leg?.settleDate);
					const durationMinutes = Math.max(1, Math.round((+closeTime - +openTime) / 60000));
					const bSubtotal = Number(b?.subtotal || 0);   // buy leg 作為 open
					const sSubtotal = Number(leg?.subtotal || 0); // sell leg 作為 close
					const bQty = Number(b?.qty || 1);
					const sQty = Number(leg?.qty || 1);
					const fees = bSubtotal * (matched / bQty) + sSubtotal * (matched / sQty);
					const bType = String((b as any)?.instrumentType || (b as any)?.assetClass || '').toUpperCase();
					const sType = String((leg as any)?.instrumentType || (leg as any)?.assetClass || '').toUpperCase();
					const codeStr = String((b as any)?.code || (leg as any)?.code || '');
					const isOptionPair = bType === 'OPTION' || sType === 'OPTION' || /\b(\d+\.?\d*)(C|P)\b/i.test(codeStr);
					const multiplier = isOptionPair ? 100 : 1;
					// 多頭：買開（b.price）→ 賣平（leg.price），盈利 = 賣價 - 買價
					const pnl = ((Number(leg?.price || 0) - Number(b?.price || 0)) * matched * multiplier) - fees;
					matches.push({ code, openTime, closeTime, qty: matched, openPrice: Number(b?.price || 0), closePrice: Number(leg?.price || 0), fees, pnl, durationMinutes, closeSide: 'Sell' });
					if (b.remaining <= 0) openBuys.shift();
				}
				// 剩餘作為空頭開倉
				if (qtyLeft > 0) openSells.push({ ...leg, remaining: qtyLeft });
			}
		}
	}
	return matches;
}

export function analyzeStatement(input: ConvertResponse) {
	let rows = input?.trades?.rows || [];
	if (!rows.length) {
		return {
			stats: { totalTrades: 0, wins: 0, losses: 0, winRate: 0, totalFees: 0, totalDeltaUSD: 0, pnlUSD: 0, largestWin: 0, largestLoss: 0, averageWin: 0, averageLoss: 0 } as OverviewStats,
			charts: emptyCharts(),
			matches: [],
			rows: [],
		};
	}

	// 兼容：如果後端返回 CSV 風格列名，先做歸一化
	rows = rows.map((r: any) => {
		// 若已符合結構則原樣返回
		if (r && (r.datetime || r.settleDate) && r.code && typeof r.qty !== 'undefined' && typeof r.price !== 'undefined') return r;
		const obj: any = { ...r };
		const datePart = String((obj.Date || obj.date || '').trim());
		const timePart = String((obj.Time || obj.time || '').trim());
		const symbol = String((obj.Symbol || obj.symbol || obj.Code || obj.code || '').trim());
		const qty = Number(obj.Quantity || obj.qty || obj.Qty || 0);
		const price = Number(obj.Price || obj.price || 0);
		const sideStr = String((obj.Side || obj.side || '').trim());
		const option = String((obj.Option || obj.option || '').trim());
		const commission = Number(obj.Commission || obj.commission || 0);
		const transFee = Number(obj.TransFee || obj.transFee || 0);
		const ecnFee = Number(obj.ECNFee || obj.ecnFee || 0);
		const subtotal = commission + transFee + ecnFee;
		const datetime = (datePart || timePart) ? `${datePart} ${timePart}`.trim() : undefined;
		const instrumentType = option ? 'OPTION' : undefined;
		const code = option || symbol || (obj.Name || obj.name || '');
		const isBuy = /buy|買|买/i.test(sideStr);
		const multiplier = instrumentType === 'OPTION' || /\b(\d+\.?\d*)(C|P)\b/i.test(code) ? 100 : 1;
		const delta = (isBuy ? -1 : 1) * qty * price * multiplier;
		return {
			side: sideStr,
			code,
			name: code,
			market: symbol,
			currency: 'USD',
			datetime,
			settleDate: datetime,
			qty,
			price,
			amount: qty * price * multiplier,
			delta,
			fees: { commission, platform: 0, settlement: transFee, activity: 0, audit: ecnFee },
			subtotal,
			instrumentType,
			assetClass: instrumentType || 'EQUITY',
		};
	});

	// FIFO 配对真实笔数
	const matches = fifoMatchTrades(rows as any);
	const totalFees = sum(matches.map(m => m.fees));
	const pnlNet = sum(matches.map(m => m.pnl));
	const wins = matches.filter(m => m.pnl > 0).length;
	const losses = matches.filter(m => m.pnl < 0).length;
	const winRate = matches.length ? wins / matches.length : 0;
	const largestWin = matches.length ? Math.max(...matches.map(m => m.pnl)) : 0;
	const largestLoss = matches.length ? Math.min(...matches.map(m => m.pnl)) : 0;
	const averageWin = wins ? sum(matches.filter(m => m.pnl > 0).map(m => m.pnl)) / wins : 0;
	const averageLoss = losses ? sum(matches.filter(m => m.pnl < 0).map(m => m.pnl)) / losses : 0;

	// 分组：按开仓时间（或平仓时间）统计分布与绩效
	const byWeekdayMap = new Map<string, { count: number; pnl: number }>();
	const byHourMap = new Map<string, { count: number; pnl: number }>();
	const byMonthMap = new Map<string, { count: number; pnl: number }>();
	const byDurationMap = new Map<string, { count: number; pnl: number }>();

	for (const m of matches) {
		const d = m.openTime; // 以开仓时间聚合
		const weekday = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];
		const hour = `${d.getHours().toString().padStart(2,'0')}:00`;
		const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
		const dur = durationBucket(m.durationMinutes);
		accumulate(byWeekdayMap, weekday, { delta: m.pnl, subtotal: 0 } as any);
		accumulate(byHourMap, hour, { delta: m.pnl, subtotal: 0 } as any);
		accumulate(byMonthMap, month, { delta: m.pnl, subtotal: 0 } as any);
		accumulateKey(byDurationMap, dur, m.pnl);
	}

	const charts: GroupCharts = {
		byWeekday: toCharts(byWeekdayMap),
		byHour: toCharts(byHourMap),
		byMonth: toCharts(byMonthMap),
		byDuration: toCharts(byDurationMap),
	};

	// 资金流折线：按日期合计 amount
	if ((input as any).fundsFlow?.rows?.length) {
		const byDate = new Map<string, number>();
		for (const r of (input as any).fundsFlow.rows) {
			const key = String(r?.date || '');
			byDate.set(key, (byDate.get(key) || 0) + Number(r?.amount || 0));
		}
		charts.fundsFlow = { series: Array.from(byDate.entries()).sort((a,b)=> a[0].localeCompare(b[0])).map(([k,v])=> ({ label: k, value: Number(v.toFixed(2)) })) };
	}
	// 资产分布饼图：取 endOverview.breakdown item->totalHKD
	if ((input as any).endOverview?.breakdown?.length) {
		charts.assetsBreakdown = { series: (input as any).endOverview.breakdown.map((b: any) => ({ label: b.item, value: Number(b.totalHKD || 0) })) };
	}

	const stats: OverviewStats = {
		totalTrades: matches.length,
		wins,
		losses,
		winRate,
		totalFees,
		totalDeltaUSD: sum((rows as any[]).map(r => Number(r.delta || 0))),
		pnlUSD: pnlNet,
		largestWin,
		largestLoss,
		averageWin,
		averageLoss,
	};

	return { stats, charts, matches, rows };
}

function emptyCharts(): GroupCharts {
	return {
		byWeekday: { distribution: [], performance: [] },
		byHour: { distribution: [], performance: [] },
		byMonth: { distribution: [], performance: [] },
		byDuration: { distribution: [], performance: [] },
	};
}

function accumulate(map: Map<string, { count: number; pnl: number }>, key: string, r: any) {
	const cur = map.get(key) || { count: 0, pnl: 0 };
	cur.count += 1;
	cur.pnl += Number(r.delta || 0) - Number(r.subtotal || 0);
	map.set(key, cur);
}

function accumulateKey(map: Map<string, { count: number; pnl: number }>, key: string, pnl: number) {
	const cur = map.get(key) || { count: 0, pnl: 0 };
	cur.count += 1;
	cur.pnl += pnl;
	map.set(key, cur);
}

function toCharts(map: Map<string, { count: number; pnl: number }>): { distribution: ChartSeries[]; performance: ChartSeries[] } {
	const keys = Array.from(map.keys()).sort(sortKey);
	return {
		distribution: keys.map(k => ({ label: k, value: map.get(k)!.count })),
		performance: keys.map(k => ({ label: k, value: Number(map.get(k)!.pnl.toFixed(2)) })),
	};
}

function sortKey(a: string, b: string) {
	// 尝试将 00:00, 01:00 顺序、weekday顺序、月份顺序处理
	const idxA = orderIndex(a);
	const idxB = orderIndex(b);
	return idxA - idxB;
}

function orderIndex(k: string) {
	const weekday = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
	const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
	if (/^\d{2}:00$/.test(k)) return parseInt(k.slice(0,2),10);
	if (weekday.includes(k)) return 100 + weekday.indexOf(k);
	if (month.includes(k)) return 200 + month.indexOf(k);
	if (k.startsWith('<') || k.includes(':')) return 300 + durationOrder(k);
	return 1000;
}

function durationBucket(mins: number) {
	if (mins < 60) return '< 1:00';
	if (mins < 120) return '1:00 - 1:59';
	if (mins < 240) return '2:00 - 3:59';
	if (mins < 480) return '4:00 - 7:59';
	if (mins < 960) return '8:00 - 15:59';
	return '>= 16:00';
}

function durationOrder(k: string) {
	const order = ['< 1:00','1:00 - 1:59','2:00 - 3:59','4:00 - 7:59','8:00 - 15:59','>= 16:00'];
	const i = order.indexOf(k);
	return i >= 0 ? i : 99;
} 