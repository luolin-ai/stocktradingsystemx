import { tavily } from '@tavily/core';

let cached: ReturnType<typeof tavily> | null = null;

export function getTavilyClient() {
	if (cached) return cached;
	const apiKey = process.env.TAVILY_API_KEY;
	if (!apiKey) {
		throw new Error('缺少 TAVILY_API_KEY');
	}
	cached = tavily({ apiKey });
	return cached;
} 