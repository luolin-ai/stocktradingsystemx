import { getAuth } from '../../../../lib/auth';
import { toNextJsHandler } from 'better-auth/next-js';
import type { NextRequest } from 'next/server';

async function getHandler() {
  const auth = await getAuth();
  return toNextJsHandler(auth);
}

export const GET = async (req: NextRequest, ctx: any) => {
  const handler = await getHandler();
  // @ts-ignore
  return handler.GET(req, ctx);
};

export const POST = async (req: NextRequest, ctx: any) => {
  const handler = await getHandler();
  // @ts-ignore
  return handler.POST(req, ctx);
}; 