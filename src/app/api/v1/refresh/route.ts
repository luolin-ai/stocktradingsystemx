import { NextRequest, NextResponse } from 'next/server';

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  } as Record<string,string>;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function GET(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: { ...corsHeaders(req), 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: { ...corsHeaders(req), 'Cache-Control': 'no-store' } });
} 