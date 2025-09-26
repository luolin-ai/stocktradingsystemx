"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Box,
  Heading,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Spinner,
  Text,
  Input,
  Checkbox,
  Badge,
  Select,
  VStack,
  Divider,
  Card,
  CardHeader,
  CardBody,
} from '@chakra-ui/react';
import { useAuthContext } from '../../../contexts/AuthContext';

interface PendingUserItem {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  companyName?: string;
  phone?: string;
  createdAt?: string;
  membershipStatus?: 'pending' | 'active' | 'expired' | string;
  membershipExpiry?: string;
  isEmailVerified?: boolean;
}

export default function ReviewPage() {
  const { user, isAuthenticated, isLoading } = useAuthContext();
  const [items, setItems] = useState<PendingUserItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);
  const [limit, setLimit] = useState<number>(20);
  const [approveDays, setApproveDays] = useState<string>('365');
  const [approveDate, setApproveDate] = useState<string>('');
  const [query, setQuery] = useState<string>('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<'pending' | 'active'>('pending');
  const [editing, setEditing] = useState<null | PendingUserItem>(null);
  const [editValues, setEditValues] = useState<{ firstName?: string; lastName?: string; companyName?: string; phone?: string; membershipExpiry?: string; newPassword?: string; membershipStatus?: string }>({});
  const [clearUserId, setClearUserId] = useState<string>('');
  const [chartingSymbol, setChartingSymbol] = useState<string>('0700:HK');
  const [chartingName, setChartingName] = useState<string>('');
  const [chartingLang, setChartingLang] = useState<string>('zh-Hant-HK');
  const toast = useToast();
  const router = useRouter();

  const formatDate = (value?: string) => {
    if (!value) return '-';
    const d = new Date(value);
    return isNaN(d.getTime()) ? '-' : d.toLocaleString();
  };

  const renderStatus = (u: PendingUserItem) => (
    <HStack>
      <Badge colorScheme={u.isEmailVerified ? 'green' : 'yellow'}>{u.isEmailVerified ? '已验证邮箱' : '未验证邮箱'}</Badge>
      <Badge colorScheme={u.membershipStatus === 'active' ? 'purple' : (u.membershipStatus === 'expired' ? 'red' : 'gray')}>
        {(u.membershipStatus || (tab === 'pending' ? 'pending' : 'active')).toUpperCase()}
      </Badge>
    </HStack>
  );

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      toast({ title: '已复制用户ID', status: 'success', duration: 1200 });
    } catch {
      toast({ title: '复制失败', status: 'error' });
    }
  };

  const getPhone = (u: any): string => {
    return (u?.phone || u?.phoneNumber || u?.mobile || u?.tel || '').toString() || '-';
  };

  useEffect(() => {
    // Wait for auth to initialize
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/innox/sign-in');
      return;
    }
    if (user?.role !== 'admin') {
      router.replace('/innox/dashboard');
      return;
    }
    void fetchList(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isLoading, user, page]);

  const fetchList = async (p: number) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token') || '';
      const params = new URLSearchParams({ page: String(p), limit: String(limit), q: query, status: tab });
      const res = await fetch(`/api/admin/users/pending?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setItems(data.data.items || []);
        setTotal(data.data.total || 0);
        setSelected({});
      } else {
        toast({ title: '加载失败', description: data.error || '无法获取待审核用户', status: 'error' });
      }
    } catch (e) {
      toast({ title: '网络错误', description: '请稍后重试', status: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const clearAllReviews = async () => {
    try {
      const res = await fetch('/api/admin/trading/ai/clear-reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const j = await res.json();
      if (j?.success) toast({ title: `已清空AI点评（${j.modified} 条）`, status: 'success' });
      else toast({ title: '清空失败', description: j?.error || 'unknown', status: 'error' });
    } catch (e: any) { toast({ title: '网络错误', description: String(e?.message || e), status: 'error' }); }
  };

  const clearByUser = async () => {
    if (!clearUserId.trim()) { toast({ title: '请输入用户ID', status: 'warning' }); return; }
    try {
      const res = await fetch('/api/admin/trading/ai/clear-reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: clearUserId.trim() }) });
      const j = await res.json();
      if (j?.success) toast({ title: `已清空該用戶AI点评（${j.modified} 条）`, status: 'success' });
      else toast({ title: '清空失败', description: j?.error || 'unknown', status: 'error' });
    } catch (e: any) { toast({ title: '网络错误', description: String(e?.message || e), status: 'error' }); }
  };

  const approveBatch = async () => {
    const ids = Object.keys(selected).filter((k) => selected[k]);
    if (ids.length === 0) return;
    for (const id of ids) {
      // 串行简单处理，便于控制状态
      // 可改为 Promise.all 并加并发限制
      await approve(id);
    }
  };

  const rejectBatch = async () => {
    const ids = Object.keys(selected).filter((k) => selected[k]);
    if (ids.length === 0) return;
    for (const id of ids) {
      await reject(id);
    }
  };

  const removeUser = async (id: string) => {
    try {
      // 不再需要自帶 JWT，後端使用 better-auth 會話驗證
      const res = await fetch(`/api/admin/users/delete?userId=${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast({ title: '删除成功', status: 'success' });
        await fetchList(page);
      } else {
        toast({ title: '删除失败', description: data.error || '请稍后重试', status: 'error' });
      }
    } catch (e) {
      toast({ title: '网络错误', description: '请稍后重试', status: 'error' });
    }
  };

  const approve = async (id: string) => {
    try {
      const token = localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token') || '';
      const days = parseInt(approveDays || '365', 10) || 365;
      const res = await fetch('/api/admin/users/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: id, membershipExpiryDays: approveDate ? undefined : days, membershipExpiryDate: approveDate || undefined }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast({ title: '审批成功', status: 'success' });

        const newTotal = Math.max(0, total - 1);
        let newPage = page;
        // 如果当前页已没有数据且不是第一页，则回退一页
        if (newTotal > 0 && (page - 1) * limit >= newTotal) {
          newPage = Math.max(1, page - 1);
        }

        setTotal(newTotal);
        if (newPage !== page) {
          setPage(newPage); // useEffect 会触发刷新
        } else {
          // 直接刷新本页
          await fetchList(page);
        }
      } else {
        toast({ title: '审批失败', description: data.error || '请稍后重试', status: 'error' });
      }
    } catch (e) {
      toast({ title: '网络错误', description: '请稍后重试', status: 'error' });
    }
  };

  const reject = async (id: string) => {
    try {
      const token = localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token') || '';
      const res = await fetch('/api/admin/users/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: id }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast({ title: '拒绝成功', status: 'success' });

        const newTotal = Math.max(0, total - 1);
        let newPage = page;
        // 如果当前页已没有数据且不是第一页，则回退一页
        if (newTotal > 0 && (page - 1) * limit >= newTotal) {
          newPage = Math.max(1, page - 1);
        }

        setTotal(newTotal);
        if (newPage !== page) {
          setPage(newPage); // useEffect 会触发刷新
        } else {
          // 直接刷新本页
          await fetchList(page);
        }
      } else {
        toast({ title: '拒绝失败', description: data.error || '请稍后重试', status: 'error' });
      }
    } catch (e) {
      toast({ title: '网络错误', description: '请稍后重试', status: 'error' });
    }
  };

  const openEdit = (u: PendingUserItem) => {
    setEditing(u);
    setEditValues({
      firstName: u.firstName,
      lastName: u.lastName,
      companyName: u.companyName,
      phone: getPhone(u),
      membershipExpiry: u.membershipExpiry ? new Date(u.membershipExpiry).toISOString().slice(0, 10) : '',
      membershipStatus: u.membershipStatus || 'active',
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      const token = localStorage.getItem('auth-token') || sessionStorage.getItem('auth-token') || '';
      const res = await fetch('/api/admin/users/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          userId: editing._id,
          firstName: editValues.firstName,
          lastName: editValues.lastName,
          companyName: editValues.companyName,
          phone: editValues.phone,
          membershipExpiry: editValues.membershipExpiry,
          membershipStatus: editValues.membershipStatus,
          newPassword: editValues.newPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast({ title: '保存成功', status: 'success' });
        setEditing(null);
        await fetchList(page);
      } else {
        toast({ title: '保存失败', description: data.error || '请稍后重试', status: 'error' });
      }
    } catch (e) {
      toast({ title: '网络错误', description: '请稍后重试', status: 'error' });
    }
  };

  // Charting AI maintenance
  const clearCharting = async () => {
    try {
      const res = await fetch('/api/admin/charting/ai/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: chartingSymbol.trim().toUpperCase(), lang: chartingLang }) });
      const j = await res.json();
      if (j?.success) toast({ title: `已清空 ${chartingSymbol}（${chartingLang}）緩存：${j.deleted} 條`, status: 'success' });
      else toast({ title: '清空失敗', description: j?.error || 'unknown', status: 'error' });
    } catch (e:any) { toast({ title: '網絡錯誤', description: String(e?.message||e), status: 'error' }); }
  };
  const regenCharting = async () => {
    try {
      // 先清空再請求生成
      await clearCharting();
      const r = await fetch('/api/innox/charting/ai-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbol: chartingSymbol.trim(), name: chartingName.trim(), force: true, lang: chartingLang }) });
      const j = await r.json();
      if (r.ok && j?.success) toast({ title: '已重新生成', status: 'success' });
      else toast({ title: '生成失敗', description: j?.error || 'unknown', status: 'error' });
    } catch (e:any) { toast({ title: '網絡錯誤', description: String(e?.message||e), status: 'error' }); }
  };
  const clearChartingAll = async () => {
    try {
      const res = await fetch('/api/admin/charting/ai/clear', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
      const j = await res.json();
      if (j?.success) toast({ title: `已清空全部股票緩存：${j.deleted} 條`, status: 'success' });
      else toast({ title: '清空失敗', description: j?.error || 'unknown', status: 'error' });
    } catch (e:any) { toast({ title: '網絡錯誤', description: String(e?.message||e), status: 'error' }); }
  };

  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <Box p={6}>
        <Spinner />
      </Box>
    );
  }

  return (
    <Box p={6} pt={24}>
      <Card mb={6}>
        <CardHeader>
          <Heading size="sm">圖表 AI 評價維護</Heading>
        </CardHeader>
        <CardBody>
          <HStack spacing={3} mb={3} align="start">
            <Input size="sm" placeholder="Symbol，如 0700:HK 或 AAPL" value={chartingSymbol} onChange={(e)=> setChartingSymbol(e.target.value)} width="220px" />
            <Input size="sm" placeholder="名稱（可選，如 騰訊控股）" value={chartingName} onChange={(e)=> setChartingName(e.target.value)} width="220px" />
            <Select size="sm" value={chartingLang} onChange={(e)=> setChartingLang(e.target.value)} width="180px">
              <option value="zh-Hant-HK">zh-Hant-HK</option>
              <option value="zh-CN">zh-CN</option>
              <option value="en">en</option>
            </Select>
            <Button size="sm" variant="outline" onClick={clearCharting}>清空緩存</Button>
            <Button size="sm" colorScheme="blue" onClick={regenCharting}>清空並重算</Button>
            <Divider orientation="vertical" />
            <Button size="sm" colorScheme="red" variant="outline" onClick={clearChartingAll}>清空全部股票緩存</Button>
          </HStack>
          <Text fontSize="xs" color="gray.500">將按 symbol+語言清除緩存；重算會直接調用後端 AI 生成當前標的的評價報告。</Text>
        </CardBody>
      </Card>
      <Card mb={6}>
        <CardHeader>
          <Heading size="sm">交易 AI 點評維護</Heading>
        </CardHeader>
        <CardBody>
          <HStack spacing={3} mb={3}>
            <Button size="sm" colorScheme="red" onClick={clearAllReviews}>清空全部用戶的 AI 點評</Button>
            <Divider orientation="vertical" />
            <Input size="sm" placeholder="按用戶ID清空" value={clearUserId} onChange={(e)=> setClearUserId(e.target.value)} width="280px" />
            <Button size="sm" onClick={clearByUser}>清空指定用戶</Button>
          </HStack>
          <Text fontSize="xs" color="gray.500">此操作不可恢復，僅限管理員使用。</Text>
        </CardBody>
      </Card>

      <HStack mb={4} spacing={2}>
        <Button size="sm" colorScheme={tab === 'pending' ? 'blue' : 'gray'} variant={tab === 'pending' ? 'solid' : 'outline'} onClick={() => { setTab('pending'); setPage(1); void fetchList(1); }}>待审核</Button>
        <Button size="sm" colorScheme={tab === 'active' ? 'blue' : 'gray'} variant={tab === 'active' ? 'solid' : 'outline'} onClick={() => { setTab('active'); setPage(1); void fetchList(1); }}>已批准</Button>
      </HStack>

      <HStack justify="space-between" mb={4}>
        <Heading size="md">审核管理</Heading>
        <HStack>
          <Text>到期日期</Text>
          <Input type="date" value={approveDate} onChange={(e) => setApproveDate(e.target.value)} />
          <Text>或 天数</Text>
          <Input width="100px" value={approveDays} onChange={(e) => setApproveDays(e.target.value)} />
        </HStack>
      </HStack>

      <HStack mb={4} spacing={4}>
        <Input placeholder="搜索邮箱/姓名/公司" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); void fetchList(1); } }} />
        <Button onClick={() => { setPage(1); void fetchList(1); }} colorScheme="blue">搜索</Button>
        <Select value={limit} onChange={(e) => { setLimit(parseInt(e.target.value, 10)); setPage(1); }} width="120px">
          <option value={10}>10/页</option>
          <option value={20}>20/页</option>
          <option value={50}>50/页</option>
        </Select>
        {tab === 'pending' && (
          <HStack>
            <Button size="sm" colorScheme="green" variant="solid" onClick={approveBatch}>批量批准</Button>
            <Button size="sm" colorScheme="red" variant="outline" onClick={rejectBatch}>批量拒绝</Button>
          </HStack>
        )}
      </HStack>

      {loading ? (
        <Spinner />
      ) : (
        <>
          {items.length === 0 ? (
            <Box py={10} textAlign="center">
              <Text color="gray.500">暂无待审核用户</Text>
            </Box>
          ) : (
            <>
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th width="40px">
                      <Checkbox defaultChecked={false} checked={items.length > 0 && items.every(i => selected[i._id])} onBlur={() => {}} onChange={(e) => {
                        const next: Record<string, boolean> = {};
                        items.forEach(i => { next[i._id] = e.target.checked; });
                        setSelected(next);
                      }} />
                    </Th>
                    <Th>用户ID</Th>
                    <Th>邮箱</Th>
                    <Th>姓名</Th>
                    <Th>公司</Th>
                    <Th>电话</Th>
                    <Th>状态</Th>
                    <Th>到期时间</Th>
                    <Th>注册时间</Th>
                    <Th>操作</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {items.map((u) => (
                    <Tr key={u._id}>
                      <Td width="40px">
                        <Checkbox defaultChecked={false} checked={!!selected[u._id]} onBlur={() => {}} onChange={(e) => setSelected(prev => ({ ...prev, [u._id]: e.target.checked }))} />
                      </Td>
                      <Td>
                        <HStack>
                          <Text fontSize="sm" noOfLines={1} maxW="200px">{u._id}</Text>
                          <Button size="xs" variant="ghost" onClick={() => copyId(u._id)}>复制</Button>
                        </HStack>
                      </Td>
                      <Td>{u.email}</Td>
                      <Td>{u.firstName} {u.lastName}</Td>
                      <Td>{u.companyName || '-'}</Td>
                      <Td>{getPhone(u)}</Td>
                      <Td>{renderStatus(u)}</Td>
                      <Td>{u.membershipExpiry ? new Date(u.membershipExpiry).toLocaleDateString() : '-'}</Td>
                      <Td>{formatDate(u.createdAt)}</Td>
                      <Td>
                        {(u.membershipStatus || tab) === 'pending' ? (
                          <HStack>
                            <Button colorScheme="green" size="sm" onClick={() => approve(u._id)}>批准</Button>
                            <Button colorScheme="red" size="sm" variant="outline" onClick={() => reject(u._id)}>拒绝</Button>
                            <Button colorScheme="red" size="sm" variant="ghost" onClick={() => removeUser(u._id)}>删除</Button>
                          </HStack>
                        ) : (
                          <HStack>
                            <Button colorScheme="blue" size="sm" variant="outline" onClick={() => openEdit(u)}>编辑</Button>
                            <Button colorScheme="red" size="sm" variant="ghost" onClick={() => removeUser(u._id)}>删除</Button>
                          </HStack>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>

              <HStack mt={4} spacing={4}>
                <Button onClick={() => setPage((p) => Math.max(1, p - 1))} isDisabled={page <= 1}>上一页</Button>
                <Text>第 {page} 页 / 共 {Math.max(1, Math.ceil(total / limit))} 页</Text>
                <Button onClick={() => setPage((p) => p + 1)} isDisabled={page * limit >= total}>下一页</Button>
              </HStack>
            </>
          )}
        </>
      )}
      {editing && (
        <Box position="fixed" inset={0} bg="blackAlpha.500" display="flex" alignItems="center" justifyContent="center" zIndex={1000}>
          <Box bg="white" p={6} borderRadius="md" minW="420px">
            <Heading size="sm" mb={4}>编辑用户</Heading>
            <VStack spacing={3} align="stretch">
              <HStack>
                <Input placeholder="名" value={editValues.firstName || ''} onChange={(e) => setEditValues(v => ({ ...v, firstName: e.target.value }))} />
                <Input placeholder="姓" value={editValues.lastName || ''} onChange={(e) => setEditValues(v => ({ ...v, lastName: e.target.value }))} />
              </HStack>
              <Input placeholder="公司" value={editValues.companyName || ''} onChange={(e) => setEditValues(v => ({ ...v, companyName: e.target.value }))} />
              <Input placeholder="电话" value={editValues.phone || ''} onChange={(e) => setEditValues(v => ({ ...v, phone: e.target.value }))} />
              <HStack>
                <Input type="date" value={editValues.membershipExpiry || ''} onChange={(e) => setEditValues(v => ({ ...v, membershipExpiry: e.target.value }))} />
                <Select value={editValues.membershipStatus || 'active'} onChange={(e) => setEditValues(v => ({ ...v, membershipStatus: e.target.value }))}>
                  <option value="active">active</option>
                  <option value="expired">expired</option>
                </Select>
              </HStack>
              <Input placeholder="设置新密码（可选，≥6位）" type="password" value={editValues.newPassword || ''} onChange={(e) => setEditValues(v => ({ ...v, newPassword: e.target.value }))} />
              <HStack justify="flex-end" pt={2}>
                <Button onClick={() => setEditing(null)}>取消</Button>
                <Button colorScheme="blue" onClick={saveEdit}>保存</Button>
              </HStack>
            </VStack>
          </Box>
        </Box>
      )}
    </Box>
  );
} 