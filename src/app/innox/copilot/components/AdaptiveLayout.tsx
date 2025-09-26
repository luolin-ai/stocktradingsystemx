"use client";

import React, { useState, useEffect } from 'react';
import {
  Box,
  Flex,
  useColorModeValue,
  useBreakpointValue,
  IconButton,
  useDisclosure,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerHeader,
  DrawerBody,
  HStack,
  Text,
  useToast,
} from '@chakra-ui/react';
import { MdMenu, MdHistory, MdClose } from 'react-icons/md';
import EnhancedSidebar from './EnhancedSidebar';
import { Chat } from '../types';
import CollapsibleSidebar from 'components/common/CollapsibleSidebar';
import { useTranslation } from 'react-i18next';

// any aliases for Drawer to avoid strict children typing issues
const AnyDrawer = Drawer as any;
const AnyDrawerOverlay = DrawerOverlay as any;
const AnyDrawerContent = DrawerContent as any;
const AnyDrawerCloseButton = DrawerCloseButton as any;
const AnyDrawerHeader = DrawerHeader as any;
const AnyDrawerBody = DrawerBody as any;

interface AdaptiveLayoutProps {
  children: React.ReactNode;
  chats: Chat[];
  currentChat: Chat | null;
  isHistoryExpanded: boolean;
  onNewChat: () => void;
  onChatSelect: (chat: Chat) => void;
  onToggleFavorite: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onToggleHistory: () => void;
  onSearchChats?: (query: string) => void;
  // 自适应配置
  sidebarWidth?: string | { base: string; md: string; lg: string; xl: string };
  headerHeight?: string;
  minHeight?: string;
  maxHeight?: string;
  spacing?: string | { base: string; md: string; lg: string };
}

const AdaptiveLayout: React.FC<AdaptiveLayoutProps> = ({
  children,
  chats,
  currentChat,
  isHistoryExpanded,
  onNewChat,
  onChatSelect,
  onToggleFavorite,
  onDeleteChat,
  onToggleHistory,
  onSearchChats,
  sidebarWidth = { base: '280px', md: '320px', lg: '360px', xl: '380px' },
  headerHeight = '60px',
  minHeight = '100vh',
  maxHeight = '100vh',
  spacing = { base: '3', md: '4', lg: '6' },
}) => {
  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const { t } = useTranslation('innox/copilot');
  
  // 响应式断点检测
  const isMobile = useBreakpointValue({ base: true, md: false });
  const isTablet = useBreakpointValue({ base: false, md: true, lg: false });
  const isDesktop = useBreakpointValue({ base: false, lg: true });
  const isLargeDesktop = useBreakpointValue({ base: false, xl: true });
  
  // 折叠状态
  const [collapsed, setCollapsed] = useState(false);

  // 动态计算侧边栏宽度
  const getSidebarWidth = () => {
    if (typeof sidebarWidth === 'string') return sidebarWidth;
    if (isLargeDesktop) return sidebarWidth.xl;
    if (isDesktop) return sidebarWidth.lg;
    if (isTablet) return sidebarWidth.md;
    return sidebarWidth.base;
  };

  const sidebarW = collapsed ? '0px' : getSidebarWidth();
  
  // 动态计算间距
  const getSpacing = () => {
    if (typeof spacing === 'string') return spacing;
    if (isDesktop) return spacing.lg;
    if (isTablet) return spacing.md;
    return spacing.base;
  };
  
  // 主题颜色
  const bgColor = useColorModeValue('gray.50', 'navy.900');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const cardBg = useColorModeValue('white', 'gray.800');
  const hoverBg = useColorModeValue('gray.100', 'gray.700');

  return (
    <Box 
      h="100vh"
      bg={bgColor} 
      overflow="hidden" 
      position="fixed"
      top={0}
      left={0}
      right={0}
      bottom={0}
      display="flex"
      flexDirection="column"
      minH={minHeight}
      maxH={maxHeight}
      sx={{ overscrollBehavior: 'none', ['--copilot-sidebar-w' as any]: sidebarW }}
    >
      {/* 主内容区域 */}
      <Flex 
        flex={1} 
        overflow="hidden" 
        position="relative"
        spacing={getSpacing()}
        h="100%"
        sx={{ paddingLeft: 'var(--innox-nav-w, 0px)' }}
      >
        {/* 桌面端侧边栏 */}
        <CollapsibleSidebar
          widthExpanded={getSidebarWidth()}
          cssVarName="--copilot-sidebar-w"
          isCollapsed={collapsed}
          onToggle={() => setCollapsed(v => !v)}
          topOffsetPx={82}
        >
          <EnhancedSidebar
            chats={chats}
            currentChat={currentChat}
            isHistoryExpanded={isHistoryExpanded}
            onNewChat={onNewChat}
            onChatSelect={(c)=>{ onChatSelect(c); }}
            onToggleFavorite={onToggleFavorite}
            onDeleteChat={onDeleteChat}
            onToggleHistory={onToggleHistory}
            onSearchChats={onSearchChats}
            isMobile={false}
            width="100%"
          />
        </CollapsibleSidebar>

        {/* Toggle handled inside CollapsibleSidebar */}

        {/* 移动端菜单按钮 */}
        <Box
          display={{ base: 'block', md: 'none' }}
          position="absolute"
          top={4}
          left={4}
          zIndex={20}
        >
          <IconButton
            aria-label="Open chat menu"
            icon={isOpen ? <MdClose /> : <MdMenu />}
            variant="ghost"
            onClick={isOpen ? onClose : onOpen}
            size="lg"
            colorScheme="brand"
            bg={cardBg}
            shadow="lg"
            borderRadius="full"
            _hover={{ bg: hoverBg, transform: 'scale(1.05)' }}
            _active={{ transform: 'scale(0.95)' }}
            transition="all 0.2s ease"
          />
        </Box>

        {/* 移动端抽屉 */}
        <AnyDrawer 
          isOpen={isOpen} 
          placement="left" 
          onClose={onClose} 
          size="sm"
          autoFocus={false}
        >
          <AnyDrawerOverlay />
          <AnyDrawerContent>
            <AnyDrawerCloseButton />
            <AnyDrawerHeader borderBottom="1px" borderColor={borderColor} bg={cardBg}>
              <HStack spacing={2}>
                <MdHistory size={20} />
                <Text fontWeight="bold">{t('sidebar.history')}</Text>
              </HStack>
            </AnyDrawerHeader>
            <AnyDrawerBody p={0} bg={cardBg}>
              <EnhancedSidebar
                chats={chats}
                currentChat={currentChat}
                isHistoryExpanded={isHistoryExpanded}
                onNewChat={()=>{ onNewChat(); onClose(); }}
                onChatSelect={(c)=>{ onChatSelect(c); onClose(); }}
                onToggleFavorite={onToggleFavorite}
                onDeleteChat={onDeleteChat}
                onToggleHistory={onToggleHistory}
                onSearchChats={onSearchChats}
                isMobile={true}
                width="100%"
              />
            </AnyDrawerBody>
          </AnyDrawerContent>
        </AnyDrawer>

        {/* 主聊天区域 */}
        <Flex 
          flex={1} 
          direction="column" 
          h="full" 
          overflow="hidden" 
          bg={useColorModeValue('gray.50', 'gray.900')}
          position="relative"
          ml={{ base: 0, md: 0 }}
          pl={{ base: 0, md: 0 }}
          sx={{ paddingLeft: 'var(--copilot-sidebar-w, 0px)' }}
          transition="margin-left 0.3s ease"
          borderTopLeftRadius={{ base: '0', md: 'xl' }}
          borderBottomLeftRadius={{ base: '0', md: 'xl' }}
          boxShadow={{ base: 'none', md: '0 0 30px rgba(0,0,0,0.08)' }}
        >
          {children}
        </Flex>
      </Flex>
    </Box>
  );
};

export default AdaptiveLayout; 