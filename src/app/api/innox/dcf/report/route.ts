import { NextRequest, NextResponse } from 'next/server';

function normalizeHkSymbol(sym: string): string {
	const s = String(sym || '').trim();
	if (s.toUpperCase().endsWith(':HK')) return s.replace(/:HK$/i, '.HK');
	return s;
}

export async function POST() {
	return Response.json({ success: false, error: 'endpoint_removed' }, { status: 410 });
} 