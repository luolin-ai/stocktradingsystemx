"use client";

import { useEffect, useMemo, useState } from 'react';
import { Box, Button, Card, CardBody, CardHeader, Heading, HStack, Select, Spinner, Text, Textarea, useToast, VStack, List, ListItem, ListIcon, Divider, Switch, FormControl, FormLabel, Tag } from '@chakra-ui/react';
import { CheckCircleIcon, InfoOutlineIcon, StarIcon } from '@chakra-ui/icons';
import { useTranslation } from 'react-i18next';

function parseReview(content: string) {
  const lines = (content || '').split(/\r?\n/).map((l)=> l.trim());
  const sections: Record<string, string[]> = { conclusion: [], observations: [], actions: [] };
  let cur: keyof typeof sections | '' = '';
  for (const raw of lines) {
    const l = raw.replace(/^[-*\u2022\d+\.\)]\s*/, '').trim();
    if (!l) continue;
    const low = l.replace(/[*：:]/g,'').toLowerCase();
    if (low.includes('总体结论') || low.includes('總體結論') || low.includes('conclusion')) { cur = 'conclusion'; continue; }
    if (low.includes('关键观察') || low.includes('關鍵觀察') || low.includes('observations')) { cur = 'observations'; continue; }
    if (low.includes('可执行') || low.includes('可行') || low.includes('建議') || low.includes('建议') || low.includes('actions')) { cur = 'actions'; continue; }
    if (!cur) {
      sections.conclusion.push(l);
    } else {
      sections[cur].push(l);
    }
  }
  const hasAny = sections.conclusion.length + sections.observations.length + sections.actions.length > 0;
  return { sections, hasAny };
}

export default function AiReview() {
  const { t } = useTranslation('innox/trading');
  const toast = useToast();
  const [imports, setImports] = useState<any[]>([]);
  const [importId, setImportId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [content, setContent] = useState<string>('');
  const [showRaw, setShowRaw] = useState<boolean>(false);

  // 初始化加载最近导入
  useEffect(()=>{
    (async()=>{
      try {
        const res = await fetch('/api/innox/trading/import/history?limit=20&sort=createdAt&order=desc');
        const j = await res.json();
        if (j?.success) {
          setImports(j.list || []);
          if (j.list?.[0]?.importId) setImportId(j.list[0].importId);
        }
      } catch {}
    })();
  },[]);

  async function generateAndSave() {
    if (!importId) return;
    setLoading(true);
    try {
      const res = await fetch('/api/innox/trading/ai/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importId }) });
      const j = await res.json();
      if (j?.success) { setContent(j.content || ''); toast({ title: t('common.ok'), status: 'success' }); }
      else { toast({ title: t('common.error'), description: j?.error || 'failed', status: 'error' }); }
    } finally { setLoading(false); }
  }

  async function clearReview() {
    if (!importId) return;
    setLoading(true);
    try {
      const res = await fetch('/api/innox/trading/ai/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ importId, clear: true }) });
      const j = await res.json();
      if (j?.success) { setContent(''); toast({ title: t('aiReview.cleared', '已清空'), status: 'info' }); }
      else { toast({ title: t('common.error'), description: j?.error || 'failed', status: 'error' }); }
    } finally { setLoading(false); }
  }

  // 选择变化时：始终重新生成点评（覆盖历史）
  useEffect(()=>{
    if (!importId) return;
    setContent('');
    generateAndSave();
  }, [importId]);

  const parsed = useMemo(()=> parseReview(content), [content]);

  return (
    <Card>
      <CardHeader><Heading size="sm">{t('aiReview.title')}</Heading></CardHeader>
      <CardBody>
        <HStack spacing={3} mb={3} align="center">
          <Text>{t('aiReview.select')}</Text>
          <Select size="sm" value={importId} onChange={(e)=> setImportId(e.target.value)} width="260px">
            {imports.map((it:any)=> (<option key={it.importId} value={it.importId}>{new Date(it.createdAt).toLocaleString()} · {it.filename || it.importId}</option>))}
          </Select>
          <Button size="sm" colorScheme="blue" onClick={generateAndSave} isLoading={loading} leftIcon={undefined}>{t('aiReview.regen', '重新生成')}</Button>
          <Button size="sm" variant="outline" onClick={clearReview} isLoading={loading}>{t('aiReview.clear', '清空')}</Button>
          <FormControl display="flex" alignItems="center" width="auto" ms="auto">
            <FormLabel htmlFor="raw-toggle" mb="0" fontSize="sm">{t('aiReview.raw')}</FormLabel>
            <Switch id="raw-toggle" size="sm" isChecked={showRaw} onChange={(e)=> setShowRaw(e.target.checked)} />
          </FormControl>
        </HStack>

        {loading && <HStack><Spinner size="sm" /><Text>{t('aiReview.loading')}</Text></HStack>}

        {!loading && !!content && !showRaw && (
          <VStack align="stretch" spacing={4}>
            {parsed.hasAny ? (
              <>
                {parsed.sections.conclusion.length > 0 && (
                  <Card borderLeftWidth="4px" borderLeftColor="green.400" bg="green.50">
                    <CardHeader pb={1}>
                      <HStack><CheckCircleIcon color="green.500" /><Heading size="sm">{t('aiReview.sections.conclusion')}</Heading><Tag size="sm" colorScheme="green">{t('aiReview.tags.summary')}</Tag></HStack>
                    </CardHeader>
                    <CardBody pt={1}>
                      <List spacing={1}>
                        {parsed.sections.conclusion.map((l, idx)=> (
                          <ListItem key={idx}><ListIcon as={CheckCircleIcon} color="green.500" />{l}</ListItem>
                        ))}
                      </List>
                    </CardBody>
                  </Card>
                )}

                {parsed.sections.observations.length > 0 && (
                  <Card borderLeftWidth="4px" borderLeftColor="orange.400" bg="orange.50">
                    <CardHeader pb={1}>
                      <HStack><InfoOutlineIcon color="orange.500" /><Heading size="sm">{t('aiReview.sections.observations')}</Heading><Tag size="sm" colorScheme="orange">{t('aiReview.tags.insights')}</Tag></HStack>
                    </CardHeader>
                    <CardBody pt={1}>
                      <List spacing={1}>
                        {parsed.sections.observations.map((l, idx)=> (
                          <ListItem key={idx}><ListIcon as={InfoOutlineIcon} color="orange.500" />{l}</ListItem>
                        ))}
                      </List>
                    </CardBody>
                  </Card>
                )}

                {parsed.sections.actions.length > 0 && (
                  <Card borderLeftWidth="4px" borderLeftColor="blue.400" bg="blue.50">
                    <CardHeader pb={1}>
                      <HStack><StarIcon color="blue.500" /><Heading size="sm">{t('aiReview.sections.actions')}</Heading><Tag size="sm" colorScheme="blue">{t('aiReview.tags.actions')}</Tag></HStack>
                    </CardHeader>
                    <CardBody pt={1}>
                      <List spacing={1}>
                        {parsed.sections.actions.map((l, idx)=> (
                          <ListItem key={idx}><ListIcon as={StarIcon} color="blue.500" />{l}</ListItem>
                        ))}
                      </List>
                    </CardBody>
                  </Card>
                )}
              </>
            ) : (
              <Box whiteSpace="pre-wrap" p={3} borderWidth="1px" borderRadius="md" bg="gray.50">{content || t('aiReview.empty')}</Box>
            )}
          </VStack>
        )}

        {!loading && !!content && showRaw && (
          <Textarea value={content} onChange={()=>{}} readOnly rows={14} />
        )}

        {!loading && !content && (
          <Text fontSize="sm" color="gray.500">{t('aiReview.generating')}</Text>
        )}
      </CardBody>
    </Card>
  );
} 