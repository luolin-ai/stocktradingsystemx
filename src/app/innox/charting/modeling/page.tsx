import { redirect } from 'next/navigation';
 
export default function ModelingPage({ searchParams }: { searchParams: { [key: string]: string | string[] | undefined } }) {
	const symbol = typeof searchParams?.symbol === 'string' ? searchParams.symbol : '0700:HK';
	redirect(`/innox/charting/dcf?symbol=${encodeURIComponent(symbol)}`);
} 