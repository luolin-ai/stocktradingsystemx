"use client";

import React, { useState, useEffect } from 'react';
import {
  Box,
  VStack,
  HStack,
  Text,
  Input,
  Button,
  IconButton,
  Divider,
  useColorModeValue,
  InputGroup,
  InputLeftElement,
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
  Badge,
  Avatar,
  useBreakpointValue,
  useToast,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import {
  MdAdd,
  MdSearch,
  MdExpandLess,
  MdExpandMore,
  MdMenu,
  MdMoreVert,
  MdStar,
  MdStarBorder,
  MdDelete,
  MdHistory,
  MdChat,
  MdFavorite,
  MdSchedule,
} from 'react-icons/md';
import { Chat } from '../types';

// alias components (module scope so both components can use them)
const AnyDrawer = Drawer as any;
const AnyDrawerHeader = DrawerHeader as any;
const AnyDrawerBody = DrawerBody as any;
const AnyMenu = Menu as any;
const AnyMenuButton = MenuButton as any;
const AnyMenuList = MenuList as any;
const AnyMenuItem = MenuItem as any;

export interface EnhancedSidebarProps {
  chats: Chat[];
  currentChat: Chat | null;
  isHistoryExpanded: boolean;
  onNewChat: () => void;
  onChatSelect: (chat: Chat) => void;
  onToggleFavorite: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onToggleHistory: () => void;
  onSearchChats?: (query: string) => void;
  isMobile?: boolean;
  width?: string;
}

const EnhancedSidebar: React.FC<EnhancedSidebarProps> = ({
  chats,
  currentChat,
  isHistoryExpanded,
  onNewChat,
  onChatSelect,
  onToggleFavorite,
  onDeleteChat,
  onToggleHistory,
  onSearchChats,
  isMobile = false,
  width = "320px",
}) => {
  const { t } = useTranslation('innox/copilot');
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [searchQuery, setSearchQuery] = useState('');
  const toast = useToast();
  
  // 响应式配置
  const padding = useBreakpointValue({ base: 3, md: 4, lg: 4 });
  const fontSize = useBreakpointValue({ base: 'xs', md: 'sm', lg: 'sm' });
  
  const bgColor = useColorModeValue('white', 'navy.800');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');
  const secondaryTextColor = useColorModeValue('secondaryGray.600', 'secondaryGray.400');
  const cardBg = useColorModeValue('gray.50', 'gray.700');
  const hoverBg = useColorModeValue('gray.100', 'gray.700');

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    onSearchChats?.(value);
  };

  const filteredChats = chats.filter(chat => 
    chat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    chat.messages.some(msg => msg.content.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const favoriteChats = filteredChats.filter(chat => chat.isFavorite);
  const regularChats = filteredChats.filter(chat => !chat.isFavorite);

  // 格式化时间（i18n）
  function formatTime(date: Date | string | undefined) {
    if (!date) return '';
    const d = typeof date === 'string' ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / (24 * 3600 * 1000));
    if (diffDays <= 0) {
      return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    }
    if (diffDays < 7) return `${diffDays}天前`;
    return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`;
  }

  // 截断文本
  const truncateText = (text: string, maxLength: number = 50) => {
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  };

  const sidebarContent = (
    <VStack h="full" spacing={0} overflow="hidden">
      {/* 标题栏 */}
      <Box p={padding} w="full" flexShrink={0} borderBottom="1px" borderColor={borderColor}>
        <HStack justify="space-between" align="center">
          <HStack spacing={2}>
            <MdHistory size={16} />
            <Text fontSize="sm" fontWeight="bold" color={secondaryTextColor}>
              {t('sidebar.history')}
            </Text>
            <Badge colorScheme="brand" variant="subtle" fontSize="xs">
              {chats.length}
            </Badge>
          </HStack>
          <IconButton
            aria-label="Toggle history"
            icon={isHistoryExpanded ? <MdExpandLess /> : <MdExpandMore />}
            size="xs"
            variant="ghost"
            onClick={onToggleHistory}
          />
        </HStack>
      </Box>

      {isHistoryExpanded && (
        <>
          {/* 新建聊天按钮 */}
          <Box p={padding} w="full" flexShrink={0}>
            <Button
              leftIcon={<MdAdd />}
              colorScheme="brand"
              w="full"
              size="sm"
              onClick={onNewChat}
              borderRadius="md"
              _hover={{
                transform: 'translateY(-1px)',
                boxShadow: 'md',
              }}
              transition="all 0.2s ease"
            >
              {t('actions.newChat')}
            </Button>
          </Box>

          <Divider flexShrink={0} />

          {/* 搜索框 */}
          <Box p={padding} w="full" flexShrink={0}>
            <InputGroup size="sm">
              <InputLeftElement pointerEvents="none">
                <MdSearch color="gray.300" />
              </InputLeftElement>
              <Input
                placeholder={t('sidebar.searchPlaceholder')}
                variant="filled"
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleSearchChange(e.target.value)}
                borderRadius="md"
                _focus={{
                  borderColor: 'brand.500',
                  boxShadow: '0 0 0 1px var(--chakra-colors-brand-500)',
                }}
              />
            </InputGroup>
          </Box>

          <Divider flexShrink={0} />

          {/* 收藏夹 */}
          {favoriteChats.length > 0 && (
            <>
              <Box p={padding} w="full" flexShrink={0}>
                <HStack justify="space-between" align="center" mb={2}>
                  <HStack spacing={1}>
                    <MdFavorite size={14} color="gold" />
                    <Text fontSize="xs" fontWeight="bold" color={secondaryTextColor}>
                      {t('sidebar.favorites')} ({favoriteChats.length})
                    </Text>
                  </HStack>
                </HStack>
                <VStack spacing={3} align="stretch">
                  {favoriteChats.map(chat => (
                    <Box key={chat.id}>
                    <EnhancedChatItem
                      chat={chat}
                      isActive={currentChat?.id === chat.id}
                      onSelect={() => onChatSelect(chat)}
                      onToggleFavorite={() => onToggleFavorite(chat.id)}
                      onDelete={() => onDeleteChat(chat.id)}
                      formatTime={formatTime}
                      truncateText={truncateText}
                    />
                    </Box>
                  ))}
                </VStack>
              </Box>
              <Divider flexShrink={0} />
            </>
          )}

          {/* 聊天列表 */}
          <Box p={padding} w="full" flex={1} overflowY="auto" minH={0}>
            <HStack justify="space-between" align="center" mb={2}>
              <HStack spacing={1}>
                <MdChat size={14} />
                <Text fontSize="xs" fontWeight="bold" color={secondaryTextColor}>
                  {t('sidebar.recent')} ({regularChats.length})
                </Text>
              </HStack>
            </HStack>
            {regularChats.length > 0 ? (
              <VStack spacing={3} align="stretch">
                {regularChats.map(chat => (
                  <Box key={chat.id}>
                  <EnhancedChatItem
                    chat={chat}
                    isActive={currentChat?.id === chat.id}
                    onSelect={() => onChatSelect(chat)}
                    onToggleFavorite={() => onToggleFavorite(chat.id)}
                    onDelete={() => onDeleteChat(chat.id)}
                    formatTime={formatTime}
                    truncateText={truncateText}
                  />
                  </Box>
                ))}
              </VStack>
            ) : (
              <Box textAlign="center" py={6}>
                <VStack spacing={2}>
                  <MdChat size={32} color="gray.400" />
                  <Text fontSize="xs" color={secondaryTextColor}>
                    {searchQuery ? t('sidebar.noMatch') : t('sidebar.empty')}
                  </Text>
                  {!searchQuery && (
                    <Button
                      size="xs"
                      colorScheme="brand"
                      variant="outline"
                      onClick={onNewChat}
                    >
                      {t('sidebar.startFirst')}
                    </Button>
                  )}
                </VStack>
              </Box>
            )}
          </Box>
        </>
      )}
    </VStack>
  );

  if (isMobile) {
    return (
      <>
        <IconButton
          aria-label="Open chat menu"
          icon={<MdMenu />}
          variant="ghost"
          onClick={onOpen}
          size="lg"
          colorScheme="brand"
          bg={cardBg}
          shadow="lg"
          borderRadius="full"
          _hover={{
            bg: hoverBg,
            transform: 'scale(1.05)',
          }}
          _active={{
            transform: 'scale(0.95)',
          }}
          transition="all 0.2s ease"
        />
        
        <AnyDrawer isOpen={isOpen} placement="left" onClose={onClose} size="sm">
          <DrawerOverlay />
          <DrawerContent>
            <DrawerCloseButton />
            <AnyDrawerHeader borderBottom="1px" borderColor={borderColor}>
              <HStack spacing={2}>
                <MdHistory size={20} />
                <Text fontWeight="bold">{t('sidebar.history')}</Text>
              </HStack>
            </AnyDrawerHeader>
            <AnyDrawerBody p={0}>
              {sidebarContent}
            </AnyDrawerBody>
          </DrawerContent>
        </AnyDrawer>
      </>
    );
  }

  return (
    <Box
      w={width}
      h="full"
      borderRight="1px"
      borderColor={borderColor}
      bg={bgColor}
      display="block"
      overflow="hidden"
      position="relative"
      flexShrink={0}
      boxShadow="sm"
    >
      {sidebarContent}
    </Box>
  );
};

// 增强的聊天项组件
interface EnhancedChatItemProps {
  chat: Chat;
  isActive: boolean;
  onSelect: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
  formatTime: (date: Date | string | undefined) => string;
  truncateText: (text: string, maxLength?: number) => string;
}

const EnhancedChatItem: React.FC<EnhancedChatItemProps> = ({
  chat,
  isActive,
  onSelect,
  onToggleFavorite,
  onDelete,
  formatTime,
  truncateText,
}) => {
  const { t } = useTranslation('innox/copilot');
  const activeBgColor = useColorModeValue('brand.500', 'brand.500');
  const activeTextColor = useColorModeValue('white', 'white');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const secondaryTextColor = useColorModeValue('secondaryGray.600', 'secondaryGray.400');
  const grayHoverBg = useColorModeValue('gray.100', 'navy.600');

  return (
    <Box
      p={2}
      borderRadius="md"
      bg={isActive ? activeBgColor : 'transparent'}
      _hover={{ bg: isActive ? activeBgColor : grayHoverBg }}
      cursor="pointer"
      onClick={onSelect}
      position="relative"
      transition="all 0.2s ease"
      borderLeftWidth={isActive ? '3px' : '3px'}
      borderLeftColor={isActive ? 'brand.600' : 'transparent'}
      _group={{
        _hover: {
          transform: 'translateX(2px)',
        },
      }}
    >
      <HStack spacing={3} align="start">
        {/* 卡片左侧去掉头像，整体用立体卡片风格 */}
        
        {/* 内容区域 */}
        <VStack align="start" flex={1} spacing={0} minW={0}>
          <HStack w="full" justify="space-between">
            <Text 
              fontSize="xs" 
              fontWeight="medium" 
              color={isActive ? activeTextColor : textColor} 
              noOfLines={1}
              flex={1}
            >
              {truncateText(chat.title || 'Untitled Chat', 30)}
            </Text>
            <Text fontSize="xs" color={isActive ? activeTextColor : secondaryTextColor}>
              {formatTime(chat.lastUpdated)}
            </Text>
          </HStack>
          
          {chat.messages.length > 0 && (
            <Text 
              fontSize="xs" 
              color={isActive ? 'whiteAlpha.900' : secondaryTextColor} 
              noOfLines={1}
              opacity={0.8}
            >
              {truncateText(chat.messages[chat.messages.length - 1].content, 40)}
            </Text>
          )}
        </VStack>
        
        {/* 操作菜单 */}
        <AnyMenu>
          <AnyMenuButton
            as={IconButton}
            icon={<MdMoreVert />}
            size="xs"
            variant="ghost"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            opacity={0}
            _groupHover={{ opacity: 1 }}
            _hover={{ opacity: 1 }}
            color={isActive ? 'white' : secondaryTextColor}
          />
          <AnyMenuList>
            <AnyMenuItem
              icon={chat.isFavorite ? <MdStar /> : <MdStarBorder />}
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
            >
              {chat.isFavorite ? t('actions.unfavorite') : t('actions.favorite')}
            </AnyMenuItem>
            <MenuDivider />
            <AnyMenuItem
              icon={<MdDelete />}
              color="red.500"
              onClick={(e: React.MouseEvent) => {
                e.stopPropagation();
                onDelete();
              }}
            >
              {t('actions.deleteChat', { defaultValue: t('actions.delete') })}
            </AnyMenuItem>
          </AnyMenuList>
        </AnyMenu>
      </HStack>
    </Box>
  );
};

export default EnhancedSidebar; 