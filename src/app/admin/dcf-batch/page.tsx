"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, HStack, Input, Table, Tbody, Td, Th, Thead, Tr, Text, useToast } from '@chakra-ui/react';

export default function AdminDCFBatchPage() {
	const [rows, setRows] = useState<any[]>([]);
	const [q, setQ] = useState<string>('');
	const [page, setPage] = useState<number>(1);
	const [pageSize, setPageSize] = useState<number>(20);
	const [total, setTotal] = useState<number>(0);
	const [loading, setLoading] = useState<boolean>(false);
	const toast = useToast();

	async function load() {
		setLoading(true);
		try {
			const sp = new URLSearchParams();
			if (q.trim()) sp.set('q', q.trim());
			sp.set('page', String(page));
			sp.set('pageSize', String(pageSize));
			const r = await fetch(`/api/admin/dcf/list?${sp.toString()}`, { cache: 'no-store' });
			const j = await r.json();
			if (r.ok && j.success) { setRows(j.data || []); setTotal(Number(j.total||0)); } else { throw new Error(j?.error || `HTTP ${r.status}`); }
		} catch (e: any) {
			toast({ title: '載入失敗', description: String(e?.message||e), status: 'error' });
		} finally { setLoading(false); }
	}

	useEffect(()=>{ load(); }, [q, page, pageSize]);

	async function regen(symbol: string) {
		try {
			const r = await fetch('/api/innox/charting/ai-dcf', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ symbol, force: true }) });
			const j = await r.json();
			if (r.ok && j.success) { toast({ title: '已提交重生成', status: 'success' }); load(); } else { throw new Error(j?.error||`HTTP ${r.status}`); }
		} catch (e: any) { toast({ title: '重生成失敗', description: String(e?.message||e), status: 'error' }); }
	}

	const totalPages = useMemo(()=> Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

	return (
		<Box p={4}>
			<HStack mb={3}>
				<Input placeholder="搜尋代碼（前綴，如 07）" value={q} onChange={(e)=>{ setPage(1); setQ(e.target.value); }} />
				<Button onClick={()=> load()} isLoading={loading}>刷新</Button>
			</HStack>
			<Table size="sm" variant="simple">
				<Thead>
					<Tr>
						<Th>Symbol</Th>
						<Th>Lang</Th>
						<Th>Updated</Th>
						<Th>Actions</Th>
					</Tr>
				</Thead>
				<Tbody>
					{rows.map((r)=> (
						<Tr key={`${r.symbol}-${r.lang}`}>
							<Td>{r.symbol}</Td>
							<Td>{r.lang}</Td>
							<Td>{r.updatedAt ? new Date(r.updatedAt).toLocaleString() : ''}</Td>
							<Td>
								<HStack>
									<Button size="xs" onClick={()=> window.open(`/innox/charting/dcf?symbol=${encodeURIComponent(r.symbol)}`, '_blank')}>查看</Button>
									<Button size="xs" colorScheme="orange" onClick={()=> regen(r.symbol)}>重新生成</Button>
								</HStack>
							</Td>
						</Tr>
					))}
				</Tbody>
			</Table>
			<HStack mt={3}>
				<Text>共 {total} 條</Text>
				<Button size="sm" onClick={()=> setPage((p)=> Math.max(1, p-1))} isDisabled={page<=1}>上一頁</Button>
				<Text>{page}/{totalPages}</Text>
				<Button size="sm" onClick={()=> setPage((p)=> Math.min(totalPages, p+1))} isDisabled={page>=totalPages}>下一頁</Button>
			</HStack>
		</Box>
	);
} 