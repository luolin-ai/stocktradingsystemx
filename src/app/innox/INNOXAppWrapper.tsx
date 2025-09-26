'use client';
import React, { ReactNode } from 'react';
import { ChakraProvider } from '@chakra-ui/react';
import INNOXThemeProvider from 'components/innox/INNOXThemeProvider';
import initialTheme from 'theme/theme';

interface INNOXAppWrapperProps {
  children: ReactNode;
}

export default function INNOXAppWrapper({ children }: INNOXAppWrapperProps) {
  return (
    <INNOXThemeProvider>
      <ChakraProvider theme={initialTheme}>
        {children}
      </ChakraProvider>
    </INNOXThemeProvider>
  );
} 