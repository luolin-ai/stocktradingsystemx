import { NextRequest, NextResponse } from 'next/server';

function buildHtmlReport(out: any): string {
	const sym = String(out?.symbol || '');
	const assumptions = out?.assumptions || {};
	const valuation = out?.valuation || {};
	const sensitivity = out?.sensitivity || {};
	const projections = Array.isArray(valuation?.projections) ? valuation.projections : [];
	const labels = projections.map((p:any)=>`Y${p.year}`);
	const revenue = projections.map((p:any)=> Math.round(p.revenue));
	const fcff = projections.map((p:any)=> Math.round(p.fcff));
	const pv = projections.map((p:any)=> Math.round(p.pv));
	const evParts = [ Math.round(valuation.fcffNPV || 0), Math.round(valuation.terminalPV || 0) ];
	const chartSpecs = [
		{ id: 'rev_fcff', type: 'line', title: '收入/FCFF 預測', data: { labels, datasets: [ { label: 'Revenue', borderColor: '#4c6fff', backgroundColor: 'rgba(76,111,255,0.2)', data: revenue }, { label: 'FCFF', borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.2)', data: fcff } ] }, options: { responsive: true, scales: { y: { ticks: { callback: (v:any)=> String(v) } } } } },
		{ id: 'pv_components', type: 'bar', title: '現值組成', data: { labels: ['FCFF NPV','Terminal PV'], datasets: [ { label: '現值', backgroundColor: ['#64748b','#0ea5e9'], data: evParts } ] }, options: { responsive: true, plugins: { legend: { display: false } } } },
		{ id: 'pv_series', type: 'bar', title: '逐年PV', data: { labels, datasets: [ { label: 'PV', backgroundColor: '#a78bfa', data: pv } ] }, options: { responsive: true, plugins: { legend: { display: false } } } },
	];
	function buildSensitivityTable(): string {
		const wl = Array.isArray(sensitivity?.waccList) ? sensitivity.waccList : [];
		const gl = Array.isArray(sensitivity?.gList) ? sensitivity.gList : [];
		const grid = Array.isArray(sensitivity?.evGrid) ? sensitivity.evGrid : [];
		if (!wl.length || !gl.length) return '';
		const flat = grid.flat().filter((x:any)=> typeof x === 'number');
		const min = flat.length? Math.min(...flat) : 0;
		const max = flat.length? Math.max(...flat) : 1;
		const norm = (v:number)=> { if (!isFinite(v)) return 0; if (max===min) return 0.5; return (v-min)/(max-min); };
		let html = '<table class="w-full text-xs border border-gray-300"><thead><tr><th class="border px-2 py-1">EV / WACC \\ g</th>' + gl.map((g:number)=>`<th class="border px-2 py-1">${(g*100).toFixed(1)}%</th>`).join('') + '</tr></thead><tbody>';
		for (let i=0;i<wl.length;i++) {
			html += `<tr><td class="border px-2 py-1">${(wl[i]*100).toFixed(1)}%</td>`;
			for (let j=0;j<gl.length;j++) {
				const v = grid[i]?.[j];
				if (v == null) { html += `<td class="border px-2 py-1 text-center">—</td>`; continue; }
				const t = norm(v);
				const r = Math.round(255 * (1 - t));
				const g = Math.round(255 * t);
				html += `<td class="border px-2 py-1" style="background-color: rgba(${r},${g},128,0.25);">${Math.round(v).toLocaleString()}</td>`;
			}
			html += '</tr>';
		}
		html += '</tbody></table>';
		return html;
	}
	const sensiTable = buildSensitivityTable();
	const html = `<!DOCTYPE html><html lang="zh-Hant"><head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1" />
		<title>DCF 報告 - ${sym}</title>
		<link rel="stylesheet" href="/vendor/tailwind-2.2.19.min.css" />
		<link rel="stylesheet" href="/vendor/fonts.css" />
		<link rel="stylesheet" href="/vendor/report-theme.css" />
	</head><body class="bg-white text-gray-800">
		<div class="max-w-5xl mx-auto px-4 py-6">
			<h1 class="text-2xl font-bold mb-1">${sym} DCF 估值報告</h1>
			<p class="text-sm text-gray-500 mb-4">EV: ${Math.round(valuation.enterpriseValue||0).toLocaleString()} | 每股: ${valuation.perShare? Number(valuation.perShare).toFixed(2) : '—'}</p>
			<section class="mb-6">
				<h2 class="text-lg font-semibold mb-2">假設摘要</h2>
				<div class="grid grid-cols-2 gap-2 text-sm">
					<div>預測年數：${assumptions.years}</div>
					<div>營收成長：${Array.isArray(assumptions.revenueGrowth)? assumptions.revenueGrowth.map((x:number)=> (x*100).toFixed(1)+'%').join(', ') : (assumptions.revenueGrowth*100).toFixed(1)+'%'}</div>
					<div>營業利益率：${(assumptions.operatingMargin*100).toFixed(1)}%</div>
					<div>稅率：${(assumptions.taxRate*100).toFixed(1)}%</div>
					<div>CAPEX/Rev：${(assumptions.capexPercent*100).toFixed(1)}%</div>
					<div>折舊/Rev：${(assumptions.deprPercent*100).toFixed(1)}%</div>
					<div>NWC/Rev：${(assumptions.nwcPercent*100).toFixed(1)}%</div>
					<div>WACC：${(assumptions.wacc*100).toFixed(1)}%</div>
					<div>終值g：${(assumptions.terminalGrowth*100).toFixed(1)}%</div>
				</div>
			</section>
			<section class="mb-6">
				<h2 class="text-lg font-semibold mb-2">圖表</h2>
				<div class="space-y-6">
					<div><h3 class="text-sm font-semibold mb-1">收入/FCFF 預測</h3><canvas id="rev_fcff" height="120"></canvas></div>
					<div><h3 class="text-sm font-semibold mb-1">現值組成</h3><canvas id="pv_components" height="120"></canvas></div>
					<div><h3 class="text-sm font-semibold mb-1">逐年PV</h3><canvas id="pv_series" height="120"></canvas></div>
				</div>
			</section>
			<section class="mb-6">
				<h2 class="text-lg font-semibold mb-2">WACC × g 敏感性（EV，顏色深 → EV高）</h2>
				${sensiTable}
			</section>
		</div>
		<script>window.__DCF_CHARTS__ = ${JSON.stringify(chartSpecs)};</script>
		<script src="/vendor/chart.umd.min.js"></script>
		<script>(function(){try{const specs = window.__DCF_CHARTS__||[];specs.forEach(function(s){var c=document.getElementById(s.id); if(!c) return; new Chart(c.getContext('2d'), { type:s.type, data:s.data, options:s.options||{} });});}catch(e){}})();</script>
	</body></html>`;
	return html;
}

function normalizeHkSymbol(sym: string): string {
	const s = String(sym || '').trim();
	if (s.toUpperCase().endsWith(':HK')) return s.replace(/:HK$/i, '.HK');
	return s;
}

export async function POST() {
	return Response.json({ success: false, error: 'endpoint_removed' }, { status: 410 });
} 