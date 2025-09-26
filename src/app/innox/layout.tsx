'use client';

import {
  Box,
  useColorModeValue,
  Flex,
  Text,
  VStack,
  HStack,
  Avatar,
  Button,
  IconButton,
  useDisclosure,
  Drawer,
  DrawerBody,
  DrawerHeader,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  useToast,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  CloseButton,
  Spinner,
  Center,
} from '@chakra-ui/react';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { MdDashboard, MdAnalytics, MdBarChart, MdFilterList, MdSettings, MdTrendingUp, MdMenu, MdLogout, MdChat } from 'react-icons/md';
import INNOXThemeConfigurator from 'components/innox/INNOXThemeConfigurator';
import LanguageSwitcher from 'components/innox/LanguageSwitcher';
import ErrorBoundary from 'components/innox/ErrorBoundary';
import { useAuthContext } from '../../contexts/AuthContext';
import { INNOX_SETTINGS_PATH } from 'utils/paths';

export default function INNOXLayout({ children }: { children: React.ReactNode; }) {
  const { t } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading, user, logout: ctxLogout } = useAuthContext();

  // 全局：当静态 chunk 404/ChunkLoadError 时自动硬刷新，避免旧 HTML 指向过期分片
  useEffect(() => {
    if (typeof window === 'undefined' || process.env.NODE_ENV !== 'production') return;
    const hardReload = () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('_', String(Date.now()));
        window.location.replace(url.toString());
      } catch { window.location.reload(); }
    };
    const onError = (ev: ErrorEvent) => {
      const msg = String(ev?.message || '');
      if (msg.includes('Loading chunk') || msg.includes('ChunkLoadError')) hardReload();
    };
    const onRejection = (ev: PromiseRejectionEvent) => {
      const reason: any = ev?.reason;
      const msg = String(reason?.message || reason || '');
      if (msg.includes('Loading chunk') || msg.includes('ChunkLoadError')) hardReload();
    };
    window.addEventListener('error', onError, true);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError, true);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [dismissedNotice, setDismissedNotice] = useState(false);

  // 設計稿尺寸與樣式
  const SIDEBAR_WIDTH = '112px';
  const NAV_ITEM_HEIGHT = '63px';
  const sidebarBg = useColorModeValue(
    'linear-gradient(0deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.9)), rgba(255, 255, 255, 0.002)',
    'navy.800'
  );
  const itemActiveBg = '#DDC9F3';
  const itemShadow = useColorModeValue('45px 76px 113px 7px rgba(112, 144, 176, 0.08)', 'unset');
  const iconDefault = '#1B2559';

  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const brandColor = useColorModeValue('brand.500', 'brand.400');
  const grayBg = useColorModeValue('gray.50', 'navy.700');
  const grayHoverBg = useColorModeValue('blackAlpha.50', 'whiteAlpha.50');
  // 強化側欄導航 hover 對比度（不影響選中狀態）
  const navHoverBg = useColorModeValue('rgba(143, 42, 251, 0.12)', 'whiteAlpha.200');

  // 需在所有分支中一致調用的顏色 Hook：避免條件分支內部再調用 Hook
  const pageBg = useColorModeValue('gray.50', 'navy.900');
  const borderAlphaColor = useColorModeValue('blackAlpha.300', 'whiteAlpha.200');

  // 公共頁（不顯示導航、不要求已登入）
  const publicPaths = ['/innox/sign-in', '/innox/sign-up', '/innox/forgot-password'];
  const isPublicRoute = publicPaths.some((p) => pathname.startsWith(p));

  const navigationItems = [
    { id: 'dashboard', label: t('navigation.dashboard'), icon: MdDashboard, path: '/innox/dashboard' },
    { id: 'analysis', label: t('navigation.analysis'), icon: MdAnalytics, path: '/innox/analysis' },
    { id: 'charting', label: t('navigation.charting'), icon: MdBarChart, path: '/innox/charting' },
    { id: 'screener', label: t('navigation.screener'), icon: MdFilterList, path: '/innox/screener' },
    { id: 'trading', label: t('navigation.trading'), icon: MdTrendingUp, path: '/innox/trading' },
    // { id: 'resources', label: t('navigation.resources'), icon: MdFolder, path: '/innox/resources' },
    { id: 'copilot', label: t('navigation.copilot'), icon: MdChat, path: '/innox/copilot' },
    { id: 'settings', label: t('navigation.settings'), icon: MdSettings, path: INNOX_SETTINGS_PATH },
    // { id: 'users', label: t('navigation.userManagement'), icon: MdPeople, path: '/innox/user-management' },
  ];

  // 根據當前路徑設置活動標籤
  useEffect(() => {
    const currentItem = navigationItems.find((item) => pathname.startsWith(item.path));
    if (currentItem) setActiveTab(currentItem.id);
  }, [pathname]);

  // 佈局層權限控制：非公共頁且未登入時，跳轉到登入頁
  useEffect(() => {
    if (!isPublicRoute) {
      if (isLoading) return; // 等待會話初始化
      if (!isAuthenticated) {
        router.replace('/innox/sign-in');
      }
    }
  }, [isPublicRoute, isAuthenticated, isLoading, router]);

  // 待審核強制引導頁：已登入但未通過管理員審批或会员过期，跳轉到提示頁
  useEffect(() => {
    if (isPublicRoute) return;
    if (!isLoading && user && (user.membershipStatus === 'pending' || user.membershipStatus === 'expired')) {
      if (!pathname.startsWith('/innox/pending-approval')) {
        router.replace('/innox/pending-approval');
      }
    }
  }, [isPublicRoute, isLoading, user, pathname, router]);

  // 如果用戶為待審核或会员过期：除提示頁外一律阻斷渲染並等待重定向
  if (!isPublicRoute && !isLoading && user && (user.membershipStatus === 'pending' || user.membershipStatus === 'expired') && !pathname.startsWith('/innox/pending-approval')) {
    return (
      <Center bg={pageBg} minH="100vh" w="100vw">
        <Spinner size="lg" />
      </Center>
    );
  }

  const handleLogout = () => {
    ctxLogout?.();
    toast({ title: t('innox.messages.logoutSuccess'), description: t('innox.messages.logoutConfirm'), status: 'info', duration: 3000, isClosable: true });
  };

  const handleNavigation = (item: any) => {
    setActiveTab(item.id);
    onClose();
    router.push(item.path);
  };

  // 公共頁：渲染內容本身（不帶側邊欄與頂欄）
  if (isPublicRoute) {
    return (
      <Box bg={pageBg} minH="100vh" w="100vw">
        <Box p={{ base: 4, md: 6 }}>
          {children}
        </Box>
      </Box>
    );
  }

  // 受保護頁：會話初始化時顯示過渡
  if (!isPublicRoute && isLoading) {
    return (
      <Center bg={pageBg} minH="100vh" w="100vw">
        <Spinner size="lg" />
      </Center>
    );
  }

  // 受保護頁：顯示完整導航與內容
  return (
    <Box bg={pageBg} h="100vh" w="100vw" sx={{ ['--innox-nav-w' as any]: SIDEBAR_WIDTH }} data-nav-collapsed={'0'}>
      {/* 側邊欄 */}
      <Box position="fixed" left="0" top="0" h="100vh" w={SIDEBAR_WIDTH} bg={sidebarBg} borderRight="1px solid" borderColor={borderAlphaColor} transition="width 0.25s ease" display={{ base: 'none', md: 'block' }} zIndex="1000" boxShadow={itemShadow}>
        {/* Logo */}
        <Flex h="86px" alignItems="center" justifyContent="center" borderBottom="1px solid" borderColor={borderAlphaColor}>
          <Box w="100%" textAlign="center">
            <img src="/img/dashboards/logo.png" alt="INNOX" style={{ width: 68, height: 'auto', display: 'inline-block' }} />
          </Box>
        </Flex>

        {/* 導航菜單：圖標在上，文字在下 */}
        <VStack spacing={3} mt="12px" px="0">
          {navigationItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id;
            const iconColor = isActive ? 'white' : '#1B2559';
            return (
              <Button
                key={item.id}
                w="80px"
                minW="79px"
                h={NAV_ITEM_HEIGHT}
                mx="auto"
                justifyContent="center"
                px="0"
                bg={isActive ? brandColor : 'transparent'}
                color={textColor}
                _hover={{ bg: isActive ? brandColor : navHoverBg }}
                onClick={() => handleNavigation(item)}
                borderRadius="12px"
                boxShadow={'none'}
              >
                <VStack spacing="6px" w="100%" align="center" justify="center">
                  <IconComponent size={26} color={iconColor as any} />
                  <Text fontSize="12px" fontWeight="600" color={isActive ? 'white' : '#1B2559'} noOfLines={1} textAlign="center">
                    {item.label}
                  </Text>
                </VStack>
              </Button>
            );
          })}
        </VStack>

        {/* 底部操作（簡化）：僅保留退出登入 */}
        <Box position="absolute" bottom="20px" left="20px" right="20px">
          <Button w="100%" h="44px" variant="ghost" leftIcon={<MdLogout />} onClick={handleLogout} borderRadius="12px" _hover={{ bg: navHoverBg }}>
            {t('navigation.logout', { ns: 'common' })}
          </Button>
        </Box>
      </Box>

      {/* 主內容區域 */}
      <Box ml={{ base: '0', md: SIDEBAR_WIDTH }} h={{ base: 'auto', md: '100vh' }} minH="100vh" overflow="hidden" transition="margin-left 0.25s ease">
        {/* 頂部導航欄（全局關閉） */}
        <Box display="none" />

        {/* 狀態提示條：待審核 / 已過期 / 未驗證 */}
        {!dismissedNotice && user && (
          (user.membershipStatus === 'pending' || user.membershipStatus === 'expired' || !user.isEmailVerified) ? (
            <Alert status={user.membershipStatus === 'expired' ? 'error' : 'warning'}>
              <AlertIcon />
              <Box>
                <AlertTitle>
                  {user.membershipStatus === 'expired' ? t('innox:messages.membershipExpiredTitle') || 'Membership expired' : t('innox:messages.actionRequired') || 'Action required'}
                </AlertTitle>
                <AlertDescription>
                  {!user.isEmailVerified ? (t('innox:messages.verifyEmail') || 'Please verify your email.') : null}
                  {user.membershipStatus === 'pending' ? (t('innox:messages.awaitingApproval') || 'Your account is pending approval.') : null}
                  {user.membershipStatus === 'expired' ? (t('innox:messages.renewMembership') || 'Please renew your membership.') : null}
                </AlertDescription>
              </Box>
              <CloseButton ml="auto" onClick={() => setDismissedNotice(true)} />
            </Alert>
          ) : null
        )}

        {/* 內容區域 */}
        <Box h={{ base: 'auto', md: '100vh' }} overflow="auto" p={{ base: 3, md: 6 }}>
          {children}
        </Box>
      </Box>

      {/* 移動端側邊欄（改為標準 Drawer，移除 AnyDrawer） */}
      <Drawer
        isOpen={isOpen}
        placement="left"
        onClose={onClose}
        size="xs"
        children={(
          <>
            <DrawerOverlay />
            <DrawerContent>
              <DrawerCloseButton />
              <DrawerHeader borderBottom="1px" borderColor={borderColor}>
                <Text>{t('innox:title')}</Text>
              </DrawerHeader>
              <DrawerBody p={0}>
                <VStack spacing={0} mt="20px">
                  {navigationItems.map((item) => {
                    const IconComponent = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <Button key={item.id} w="100%" h="50px" justifyContent="flex-start" px="20px" bg={isActive ? brandColor : 'transparent'} color={isActive ? 'white' : textColor} _hover={{ bg: isActive ? brandColor : grayHoverBg }} onClick={() => handleNavigation(item)} borderRadius="0" leftIcon={<IconComponent />}>
                        {item.label}
                      </Button>
                    );
                  })}
                  <Button w="100%" h="50px" justifyContent="flex-start" px="20px" variant="ghost" onClick={handleLogout} leftIcon={<MdLogout />} borderRadius="0">
                    {t('navigation.logout', { ns: 'common' })}
                  </Button>
                </VStack>
              </DrawerBody>
            </DrawerContent>
          </>
        )}
      />
    </Box>
  );
} 