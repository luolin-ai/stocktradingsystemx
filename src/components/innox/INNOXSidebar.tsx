import React from 'react';
import { Box, VStack, Button, Text, useColorModeValue, useToken } from '@chakra-ui/react';
import { usePathname, useRouter } from 'next/navigation';
import { MdDashboard, MdAnalytics, MdBarChart, MdFilterList, MdFolder, MdSmartToy, MdSettings, MdPeople } from 'react-icons/md';

export type INNOXSidebarItem = { id: string; label: string; icon: any; to?: string; aliases?: string[] };

export default function INNOXSidebar(props: { items: INNOXSidebarItem[]; width?: string }) {
  const { items, width = '112px' } = props;
  const pathname = usePathname();
  const router = useRouter();

  const borderColor = useColorModeValue('blackAlpha.300', 'whiteAlpha.300');
  const bg = useColorModeValue(
    'linear-gradient(0deg, rgba(255,255,255,0.9), rgba(255,255,255,0.9)), rgba(255,255,255,0.002)',
    'navy.800'
  );
  const textColor = useColorModeValue('#1B2559', 'white');
  const hoverBg = useColorModeValue('blackAlpha.50', 'whiteAlpha.50');
  const [brand500, brand400] = useToken('colors', ['brand.500', 'brand.400']);
  const brand = useColorModeValue(brand500, brand400);

  const norm = (s: string) => (s || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
  const isActivePath = (to?: string) => {
    if (!to) return false; const p = norm(pathname || ''); const b = norm(to);
    return p === b || p.startsWith(b + '/');
  };

  const resolveTo = (id: string, to?: string) => to || `/innox/${id}`;

  // 支持別名：傳入 'user-management' 或 '/innox/user-management' 均可
  const withInnoxBase = (s: string) => {
    const v = norm(s);
    if (!v) return v;
    return v.startsWith('/innox/') ? v : norm('/innox/' + v.replace(/^\/+/, ''));
  };
  const startsWithBase = (p: string, base: string) => p === base || p.startsWith(base + '/');
  const isActiveForItem = (item: INNOXSidebarItem, to?: string) => {
    const p = norm(pathname || '');
    const bases = [norm(resolveTo(item.id, to)), ...((item.aliases || []).map(withInnoxBase))];
    return bases.some((b) => !!b && startsWithBase(p, b));
  };

  return (
    <Box position="fixed" top={0} left={0} h="100vh" w={width}
      bg={bg} borderRight="1px solid" borderColor={borderColor} zIndex={2100}
      sx={{ isolation: 'isolate' }}>
      <VStack spacing={0} mt="86px">
        {items.map((it) => {
          const to = resolveTo(it.id, it.to);
          const isAct = isActiveForItem(it, to);
          const Icon = it.icon;
          const iconColor = isAct ? '#FFFFFF' : String(textColor);
          const textCol = isAct ? '#FFFFFF' : String(textColor);
          const bgCol = isAct ? String(brand) : 'transparent';
          return (
            <Button key={it.id} w="100%" h="63px" borderRadius="10px" px={0} justifyContent="center"
              variant="ghost"
              bg={bgCol}
              _hover={{ bg: bgCol }}
              _active={{ bg: bgCol }}
              borderWidth={isAct ? '1px' : '0px'} borderColor={isAct ? 'brand.500' : 'transparent'}
              onClick={() => router.push(to)}
              sx={{ '& svg': { color: iconColor + ' !important' }, '& p': { color: textCol + ' !important' } }}
            >
              <VStack spacing="6px">
                <Icon size={28} />
                <Text fontSize="13px" fontWeight="600">{it.label}</Text>
              </VStack>
            </Button>
          );
        })}
      </VStack>
    </Box>
  );
} 