import { getAuth } from '../../../../lib/auth';
import { toNextJsHandler } from 'better-auth/next-js';
import type { NextRequest } from 'next/server';

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  } as Record<string, string>;
}

export async function OPTIONS(req: NextRequest) {
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

async function getHandler() {
  const auth = await getAuth();
  return toNextJsHandler(auth);
}

export const GET = async (req: NextRequest, ctx: any) => {
  const handler = await getHandler();
  const res = await (handler as any).GET(req, ctx);
  Object.entries(corsHeaders(req)).forEach(([k, v]) => res.headers.set(k, v));
  return res;
};

export const POST = async (req: NextRequest, ctx: any) => {
  const handler = await getHandler();
  const res = await (handler as any).POST(req, ctx);
  Object.entries(corsHeaders(req)).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}; 