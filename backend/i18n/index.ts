import { NextRequest } from 'next/server';
import path from 'path';
import fs from 'fs';

export type Locale = 'zh-CN' | 'hk' | 'en';

const localeMap: Record<string, Locale> = {
  'zh-cn': 'zh-CN',
  'zh': 'zh-CN',
  'zh-Hans': 'zh-CN',
  'zh-hans': 'zh-CN',
  'zh-tw': 'hk',
  'zh-hk': 'hk',
  'zh-Hant': 'hk',
  'zh-hant': 'hk',
  'en': 'en',
  'en-us': 'en',
  'en-GB': 'en',
};

const loadJson = (filePath: string): any => {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (e) {
    return {};
  }
};

const caches: Record<Locale, any> = {
  'zh-CN': {},
  'hk': {},
  'en': {},
};

const ensureLoaded = (locale: Locale) => {
  if (Object.keys(caches[locale]).length > 0) return;
  const baseDir = path.join(process.cwd(), 'backend', 'i18n', 'locales', locale);
  const authPath = path.join(baseDir, 'auth.json');
  caches[locale].auth = loadJson(authPath).auth || {};
};

export const getLocaleFromRequest = (req?: NextRequest): Locale => {
  // 1) Header: x-lang 或 accept-language
  const header = req?.headers?.get('x-lang') || req?.headers?.get('accept-language') || '';
  const pick = header.split(',')[0]?.trim().toLowerCase();
  if (pick && localeMap[pick]) return localeMap[pick];

  // 2) 环境变量或默认
  const envLang = (process.env.DEFAULT_LOCALE || 'zh-CN') as Locale;
  if (envLang in caches) return envLang;
  return 'zh-CN';
};

export const t = (key: string, locale: Locale = 'zh-CN', vars?: Record<string, string | number>) => {
  ensureLoaded(locale);

  // 支持命名空间，如 auth.errors.invalidCredentials
  const parts = key.split('.');
  let cur: any = caches[locale];
  for (const p of parts) {
    cur = cur?.[p];
    if (cur === undefined) break;
  }

  let text = typeof cur === 'string' ? cur : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(new RegExp(`{${k}}`, 'g'), String(v));
    }
  }
  return text;
}; 