"use client";
import React, { useEffect, useMemo, useState } from 'react';
import { 
  Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton,
  Box, HStack, VStack, Input, IconButton, Tag, TagLabel, TagCloseButton, Button, Text, useToast, Spinner,
} from '@chakra-ui/react';
import { MdSearch, MdTrendingUp } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

interface StockItem { symbol: string; name: string; exchange?: string }

export interface CompareDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (symbols: string[]) => void;
  initial?: string[];
}

const CompareDrawer: React.FC<CompareDrawerProps> = ({ isOpen, onClose, onConfirm, initial = [] }) => {
  const { t } = useTranslation('innox/copilot');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<StockItem[]>([]);
  const [selected, setSelected] = useState<string[]>(initial);
  const toast = useToast();

  // any 别名以兼容 children 类型
  const AnyDrawer = Drawer as any;
  const AnyDrawerHeader = DrawerHeader as any;
  const AnyDrawerBody = DrawerBody as any;

  useEffect(() => { if (isOpen) { setSelected(initial); setQuery(''); setResults([]); } }, [isOpen, initial]);

  const search = async () => {
    if (!query.trim()) return;
    try {
      setLoading(true);
      const resp = await fetch(`/api/innox/stocks/search?q=${encodeURIComponent(query.trim())}`);
      const data = await resp.json();
      if (resp.ok && data?.success) setResults(data.data || []);
      else setResults([]);
    } finally { setLoading(false); }
  };

  const add = (sym: string) => {
    const s = sym.toUpperCase();
    if (selected.includes(s)) return;
    if (selected.length >= 6) { toast({ title: t('compare.maxSelection'), status: 'warning' }); return; }
    setSelected(prev => [...prev, s]);
  };
  const remove = (sym: string) => setSelected(prev => prev.filter(x => x !== sym));

  return (
    <AnyDrawer isOpen={isOpen} onClose={onClose} size="lg">
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <AnyDrawerHeader>{t('compare.title')}</AnyDrawerHeader>
        <AnyDrawerBody>
          <VStack align="stretch" spacing={4}>
            <HStack>
              <Input placeholder={t('compare.placeholder')} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e)=> e.key==='Enter' && search()} />
              <IconButton aria-label={t('compare.search')} icon={<MdSearch />} onClick={search} />
            </HStack>

            <HStack spacing={2} wrap="wrap">
              {selected.map((s) => (
                <Tag key={s} size="lg" colorScheme="blue">
                  <TagLabel>{s}</TagLabel>
                  <TagCloseButton onClick={() => remove(s)} />
                </Tag>
              ))}
            </HStack>

            <Box>
              {loading ? (
                <Box display="flex" alignItems="center" gap={2}><Spinner size="sm" /><Text>{t('compare.searching')}</Text></Box>
              ) : results.length === 0 ? (
                <Text color="gray.500">{t('compare.noResults')}</Text>
              ) : (
                <VStack align="stretch" spacing={2} maxH="320px" overflowY="auto">
                  {results.map((r) => (
                    <HStack key={r.symbol} justify="space-between" p={2} borderWidth="1px" borderRadius="md">
                      <Box>
                        <Text fontWeight="bold">{r.symbol}</Text>
                        <Text fontSize="sm" color="gray.500">{r.name} {r.exchange ? `· ${r.exchange}` : ''}</Text>
                      </Box>
                      <IconButton aria-label={t('compare.add')} icon={<MdTrendingUp />} onClick={() => add(r.symbol)} />
                    </HStack>
                  ))}
                </VStack>
              )}
            </Box>

            <HStack justify="flex-end">
              <Button onClick={onClose} variant="outline">{t('compare.cancel')}</Button>
              <Button colorScheme="brand" onClick={() => onConfirm(selected)} isDisabled={selected.length === 0}>{t('compare.startCompare')}</Button>
            </HStack>
          </VStack>
        </AnyDrawerBody>
      </DrawerContent>
    </AnyDrawer>
  );
};

export default CompareDrawer; 