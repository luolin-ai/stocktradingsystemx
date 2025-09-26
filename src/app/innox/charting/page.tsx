import { redirect } from 'next/navigation';

export default async function Page({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
	const sp = await searchParams;
	const symbol = typeof sp?.symbol === 'string' ? sp.symbol : '0700:HK';
	redirect(`/innox/charting/overview?symbol=${encodeURIComponent(symbol)}`);
} 