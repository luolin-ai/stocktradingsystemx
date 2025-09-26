"use client";

import React, { useEffect } from 'react';
import { Box, IconButton, Tooltip, useColorModeValue } from '@chakra-ui/react';

export interface CollapsibleSidebarProps {
  widthExpanded?: string;
  cssVarName?: string; // CSS var name to expose current width
  isCollapsed: boolean;
  onToggle: () => void;
  topOffsetPx?: number; // deprecated in favor of vertical center
  children?: React.ReactNode;
  railWidthPx?: number; // width when collapsed (clickable rail)
}

export default function CollapsibleSidebar({
  widthExpanded = '320px',
  cssVarName = '--copilot-sidebar-w',
  isCollapsed,
  onToggle,
  topOffsetPx = 82,
  children,
  railWidthPx = 12,
}: CollapsibleSidebarProps) {
  const panelBg = useColorModeValue('white', 'navy.800');
  const border = useColorModeValue('secondaryGray.200', 'whiteAlpha.200');
  const railBg = useColorModeValue('brand.50', 'whiteAlpha.200');

  // expose current width via CSS var on documentElement
  useEffect(() => {
    const w = isCollapsed ? `${railWidthPx}px` : widthExpanded;
    document.documentElement.style.setProperty(cssVarName, w);
    return () => {
      document.documentElement.style.removeProperty(cssVarName);
    };
  }, [isCollapsed, widthExpanded, cssVarName, railWidthPx]);

  return (
    <>
      <Box
        display={{ base: 'none', md: 'block' }}
        w={isCollapsed ? `${railWidthPx}px` : widthExpanded}
        h="full"
        flexShrink={0}
        position="relative"
        transition="width 0.25s ease, box-shadow 0.25s ease, background 0.25s ease"
        overflowY="auto"
        overflowX="hidden"
        minH={0}
        bg={isCollapsed ? railBg : panelBg}
        borderRightWidth={isCollapsed ? '0' : '1px'}
        borderRightColor={border}
        boxShadow={isCollapsed ? 'none' : '0 0 24px rgba(0,0,0,0.06)'}
      >
        {!isCollapsed && children}
      </Box>

      {/* Fixed toggle button that stays visible even when collapsed */}
      <Box
        display={{ base: 'none', md: 'block' }}
        position="fixed"
        top="50%"
        transform="translateY(-50%)"
        zIndex={1200}
        sx={{
          left: `calc(var(--innox-nav-w, 0px) + var(${cssVarName}, 0px))`,
        }}
      >
        <Tooltip label={isCollapsed ? '展開側欄' : '折疊側欄'} placement="right" children={(
          <span>
            <IconButton
              aria-label={isCollapsed ? '展開側欄' : '折疊側欄'}
              size="sm"
              variant="solid"
              colorScheme="brand"
              onClick={onToggle}
              borderRadius="full"
              boxShadow="0 2px 8px rgba(0,0,0,0.15)"
              transform="translateX(-10px)"
              icon={isCollapsed ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10 6l6 6-6 6"/></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M14 6l-6 6 6 6"/></svg>
              )}
            />
          </span>
        )} />
      </Box>
    </>
  );
} 