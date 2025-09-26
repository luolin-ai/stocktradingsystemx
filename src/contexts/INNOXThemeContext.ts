import { createContext, Dispatch, SetStateAction } from 'react';

interface INNOXThemeContextType {
  mini: boolean;
  setMini: Dispatch<SetStateAction<boolean>>;
  hovered: boolean;
  setHovered: Dispatch<SetStateAction<boolean>>;
  contrast: boolean;
  setContrast: Dispatch<SetStateAction<boolean>>;
  theme: { [x: string]: any };
  setTheme: Dispatch<SetStateAction<{ [x: string]: any }>>;
  sidebarWidth?: number;
  // INNOX 特定功能
  activeColorTheme: string;
  setActiveColorTheme: Dispatch<SetStateAction<string>>;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: Dispatch<SetStateAction<boolean>>;
}

export const INNOXThemeContext = createContext<
  Partial<INNOXThemeContextType>
>({}); 