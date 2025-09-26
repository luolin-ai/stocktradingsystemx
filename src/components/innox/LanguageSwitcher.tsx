'use client';
import React, { useEffect } from 'react';
import {
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Button,
  Text,
  Icon,
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { MdLanguage } from 'react-icons/md';

const languages = [
  { code: 'zh-HK', name: '繁體中文', flag: '🇭🇰' },
  { code: 'zh-CN', name: '簡體中文', flag: '🇨🇳' },
  { code: 'en', name: 'English', flag: '🇺🇸' },
];

export default function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const handleLanguageChange = async (languageCode: string) => {
    i18n.changeLanguage(languageCode);
    localStorage.setItem('language', languageCode);
    try {
      await fetch('/api/auth/language', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ language: languageCode }) });
    } catch {}
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/auth/language');
        const data = await res.json().catch(()=>null);
        const lang = data?.success ? String(data?.data?.language || 'zh-HK') : (localStorage.getItem('language') || 'zh-HK');
        const normalized = ['zh-HK','zh-CN','en'].includes(lang) ? lang : 'zh-HK';
        if (i18n.language !== normalized) {
          i18n.changeLanguage(normalized);
        }
        localStorage.setItem('language', normalized);
      } catch {}
    })();
  }, [i18n]);

  const currentLanguage = languages.find(lang => lang.code === i18n.language) || languages[0];

  return (
    <Menu
      children={
        <>
          <MenuButton
            as={Button}
            variant="ghost"
            size="sm"
            leftIcon={<Icon as={MdLanguage} />}
            rightIcon={<Text fontSize="sm">{currentLanguage.flag}</Text>}
          >
            {currentLanguage.name}
          </MenuButton>
          <MenuList>
            {languages.map((language) => (
              <MenuItem
                key={language.code}
                onClick={() => handleLanguageChange(language.code)}
                icon={<Text fontSize="sm">{language.flag}</Text>}
              >
                {language.name}
              </MenuItem>
            ))}
          </MenuList>
        </>
      }
    />
  );
} 