'use client';
import React, { ReactNode, useState, PropsWithChildren } from 'react';
import { INNOXThemeContext } from 'contexts/INNOXThemeContext';
import initialTheme from 'theme/theme';

type INNOXThemeProviderProps = PropsWithChildren<{}>;

export default function INNOXThemeProvider({ children }: INNOXThemeProviderProps) {
  const [mini, setMini] = useState(false);
  const [contrast, setContrast] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const [activeColorTheme, setActiveColorTheme] = useState('Purple');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <INNOXThemeContext.Provider
      value={{
        mini,
        setMini,
        theme,
        setTheme,
        hovered,
        setHovered,
        contrast,
        setContrast,
        activeColorTheme,
        setActiveColorTheme,
        sidebarCollapsed,
        setSidebarCollapsed,
      }}
    >
      {children}
    </INNOXThemeContext.Provider>
  );
} 