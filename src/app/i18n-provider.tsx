'use client';
import React, { ReactNode, useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n/config';

interface I18nProviderProps {
  children: ReactNode;
}

export default function I18nProvider({ children }: I18nProviderProps) {
  useEffect(() => {
    const savedLanguage = localStorage.getItem('language');

    const normalize = (lng?: string | null) => {
      switch ((lng || '').toLowerCase()) {
        case 'hk':
        case 'zh-hk':
          return 'zh-HK';
        case 'tw':
        case 'zh-tw':
          return 'zh-HK';
        case 'zh':
        case 'cn':
        case 'zh-cn':
          return 'zh-CN';
        case 'en':
          return 'en';
        default:
          return 'zh-HK';
      }
    };

    const target = normalize(savedLanguage);
    i18n.changeLanguage(target);
    localStorage.setItem('language', target);
  }, []);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
} 