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
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  useToast,
  Image,
} from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MdDashboard, MdAnalytics, MdBarChart, MdFilterList, MdFolder, MdSettings, MdSearch, MdNotifications, MdPerson, MdAdd, MdSmartToy, MdMenu, MdLogout, MdAccountCircle, MdPeople, MdChat } from 'react-icons/md';
import { useAuthContext } from '../../contexts/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import INNOXSidebar from './INNOXSidebar';
const AnyMenu: any = Menu;
const AnyDrawer: any = Drawer;

export default function INNOXLayout(props: { [x: string]: any; children?: React.ReactNode }) {
  const { theme, setTheme, children } = props;
  const toast = useToast();
  const { t, i18n } = useTranslation();
  // 默認繁體（zh-HK），若已有存儲則使用存儲
  useEffect(() => {
    try {
      const saved = typeof window !== 'undefined' ? (localStorage.getItem('language') || '') : '';
      const target = saved || 'zh-HK';
      if (i18n.language !== target) i18n.changeLanguage(target);
    } catch {}
  }, [i18n]);
  
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const { user, logout: ctxLogout } = useAuthContext();
  const pathname = usePathname();
  const router = useRouter();

  // 尺寸常量（設計稿）
  const SIDEBAR_WIDTH = '112px';
  const NAV_ITEM_HEIGHT = '63px';

  // Colors
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('blackAlpha.300', 'whiteAlpha.200');
  const brandColor = useColorModeValue('brand.500', 'brand.400');
  const grayBg = useColorModeValue('gray.50', 'navy.700');
  const grayHoverBg = useColorModeValue('blackAlpha.50', 'whiteAlpha.50');
  const sidebarBg = useColorModeValue(
    'linear-gradient(0deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.9)), rgba(255, 255, 255, 0.002)',
    'navy.800'
  );
  const itemActiveBg = '#DDC9F3';
  const itemShadow = useColorModeValue('45px 76px 113px 7px rgba(112, 144, 176, 0.08)', 'unset');
  const iconDefault = '#1B2559';

  const navigationItems = [
    { id: 'dashboard', label: t('navigation.dashboard', { defaultValue: '儀表板' }), icon: MdDashboard },
    { id: 'analysis', label: t('navigation.analysis', { defaultValue: '公司' }), icon: MdAnalytics },
    { id: 'charting', label: t('navigation.charting', { defaultValue: '圖表' }), icon: MdBarChart },
    { id: 'screener', label: t('navigation.screener', { defaultValue: '篩選器' }), icon: MdFilterList },
    { id: 'resources', label: t('navigation.resources', { defaultValue: '資源' }), icon: MdFolder },
    { id: 'copilot', label: t('navigation.copilot', { defaultValue: 'Copilot' }), icon: MdChat },
    { id: 'settings', label: t('navigation.settings', { defaultValue: '設定' }), icon: MdSettings },
    { id: 'users', label: t('navigation.users', { defaultValue: '用戶管理' }), icon: MdPeople },
  ];

  // 根據 id 生成對應路徑（如需更精確，可在 navigationItems 補充 path 字段）
  const pathForId = (id: string) => `/innox/${id}`;
  const isActiveId = (id: string) => {
    const norm = (s: string) => (s || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
    const p = norm(pathname || '');
    const base = norm(pathForId(id));
    return p === base || p.startsWith(base + '/');
  };

  // 與路由同步選中態
  useEffect(() => {
    for (const it of navigationItems) {
      if (isActiveId(it.id)) { if (activeTab !== it.id) setActiveTab(it.id); return; }
    }
  }, [pathname]);

  const handleLogout = () => {
    ctxLogout?.();
    toast({ title: t('signIn.toasts.loginSuccess.title', { defaultValue: '已登出' }), description: t('common.messages.info', { defaultValue: '您已成功登出' }), status: 'info', duration: 3000, isClosable: true });
  };

  const handleNavigation = (item: any) => {
    const to = pathForId(item.id);
    try { router.push(to); } catch {}
    setActiveTab(item.id);
    onClose();
  };

  const renderContent = () => {
    return (
      <Box p="20px">
        <Flex direction="column" gap="20px">
          <Box>
            <Text fontSize="2xl" fontWeight="bold" color={textColor} mb="8px">
              {t('innox:app.title', { defaultValue: 'INNOX AI 系統' })} - {navigationItems.find(item => item.id === activeTab)?.label}
            </Text>
            <Text color="gray.500">
              {t('innox:app.welcome', { defaultValue: '歡迎使用 INNOX AI！當前頁面：' })}{navigationItems.find(item => item.id === activeTab)?.label}
            </Text>
          </Box>
          
          <Box p="20px" bg={useColorModeValue('white', 'navy.800')} borderRadius="lg" border="1px" borderColor={borderColor}>
            <Text color={textColor}>
              {t('innox:app.pageContent', { defaultValue: '這是頁面內容：' })}{navigationItems.find(item => item.id === activeTab)?.label}
            </Text>
          </Box>
        </Flex>
      </Box>
    );
  };

  // 別名映射，確保進入別名路徑時仍保持選中
  const aliasMap: Record<string, string[]> = {
    charting: ['charting2'],
    users: ['user-management'],
    copilot: ['chat'],
  };

  return (
    <Box bg={useColorModeValue('gray.50', 'navy.900')} h="100vh" w="100vw">
      {/* 新側邊欄 */}
      <INNOXSidebar items={navigationItems.map(it => ({ id: it.id, label: it.label, icon: it.icon, to: `/innox/${it.id}`, aliases: aliasMap[it.id] }))} width={SIDEBAR_WIDTH} />

      {/* 主内容区域 */}
      <Box 
        ml={{ base: '0', md: SIDEBAR_WIDTH }}
        transition="margin-left 0.25s ease"
        h="100vh"
        overflow="hidden"
      >
        {/* 顶部导航栏 */}
        <Flex
          h="70px"
          bg={useColorModeValue('white', 'navy.800')}
          borderBottom="1px solid"
          borderColor={borderColor}
          px="20px"
          alignItems="center"
          justifyContent="space-between"
        >
          {/* 左侧 */}
          <HStack spacing={4}>
            <IconButton
              display={{ base: 'flex', md: 'none' }}
              aria-label="Toggle menu"
              icon={<MdMenu />}
              variant="ghost"
              onClick={onOpen}
            />
            <Text fontSize="lg" fontWeight="bold" color={textColor}>
              {navigationItems.find(item => isActiveId(item.id))?.label || 'INNOX AI'}
            </Text>
          </HStack>

          {/* 右侧 */}
          <HStack spacing={4}>
            <IconButton
              aria-label="Notifications"
              icon={<MdNotifications />}
              variant="ghost"
              size="md"
            />
          </HStack>
        </Flex>

        {/* 内容区域 */}
        <Box h="calc(100vh - 70px)" overflow="auto">
          {children || renderContent()}
        </Box>
      </Box>

      {/* 移动端侧边栏（不變） */}
      <AnyDrawer isOpen={isOpen} placement="left" onClose={onClose} size="xs"><>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader borderBottom="1px" borderColor={borderColor}>
            <Text>INNOX AI</Text>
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
            </VStack>
          </DrawerBody>
        </DrawerContent>
      </></AnyDrawer>
    </Box>
  );
} 