import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// 導入翻譯文件
import enCommon from '../locales/en/common.json';
import enLanding from '../locales/en/landing.json';
import enAuth from '../locales/en/auth.json';
import enInnox from '../locales/en/innox.json';
import enInnoxCharting from '../locales/en/innox/charting.json';
import enInnoxTrading from '../locales/en/innox/trading.json';
import enInnoxScreener from '../locales/en/innox/screener.json';
import enInnoxSettings from '../locales/en/innox/settings.json';
import enInnoxDashboard from '../locales/en/innox/dashboard.json';
import enInnoxResources from '../locales/en/innox/resources.json';
import enInnoxUserManagement from '../locales/en/innox/userManagement.json';
import enInnoxCopilot from '../locales/en/innox/copilot.json';
import enInnoxPricing from '../locales/en/innox/pricing.json';
import enInnoxSignIn from '../locales/en/innox/signIn.json';
import enInnoxSignUp from '../locales/en/innox/signUp.json';
import enInnoxForgotPassword from '../locales/en/innox/forgotPassword.json';
import enInnoxAnalysis from '../locales/en/innox/analysis.json';
import enInnoxPendingApproval from '../locales/en/innox/pendingApproval.json';

import zhHKCommon from '../locales/hk/common.json';
import zhHKLanding from '../locales/hk/landing.json';
import zhHKAuth from '../locales/hk/auth.json';
import zhHKInnox from '../locales/hk/innox.json';
import zhHKInnoxCharting from '../locales/hk/innox/charting.json';
import zhHKInnoxTrading from '../locales/hk/innox/trading.json';
import zhHKInnoxScreener from '../locales/hk/innox/screener.json';
import zhHKInnoxSettings from '../locales/hk/innox/settings.json';
import zhHKInnoxDashboard from '../locales/hk/innox/dashboard.json';
import zhHKInnoxResources from '../locales/hk/innox/resources.json';
import zhHKInnoxUserManagement from '../locales/hk/innox/userManagement.json';
import zhHKInnoxCopilot from '../locales/hk/innox/copilot.json';
import zhHKInnoxPricing from '../locales/hk/innox/pricing.json';
import zhHKInnoxSignIn from '../locales/hk/innox/signIn.json';
import zhHKInnoxSignUp from '../locales/hk/innox/signUp.json';
import zhHKInnoxForgotPassword from '../locales/hk/innox/forgotPassword.json';
import zhHKInnoxAnalysis from '../locales/hk/innox/analysis.json';
import zhHKInnoxPendingApproval from '../locales/hk/innox/pendingApproval.json';



// 精簡：僅引入 zh-CN 的 screener 模塊，其他鍵回退 zh-HK/en
import zhCNCommon from '../locales/zh-CN/common.json';
import zhCNLanding from '../locales/zh-CN/landing.json';
import zhCNAuth from '../locales/zh-CN/auth.json';
import zhCNInnox from '../locales/zh-CN/innox.json';
import zhCNInnoxCharting from '../locales/zh-CN/innox/charting.json';
import zhCNInnoxTrading from '../locales/zh-CN/innox/trading.json';
import zhCNInnoxScreener from '../locales/zh-CN/innox/screener.json';
import zhCNInnoxSettings from '../locales/zh-CN/innox/settings.json';
import zhCNInnoxDashboard from '../locales/zh-CN/innox/dashboard.json';
import zhCNInnoxResources from '../locales/zh-CN/innox/resources.json';
import zhCNInnoxUserManagement from '../locales/zh-CN/innox/userManagement.json';
import zhCNInnoxCopilot from '../locales/zh-CN/innox/copilot.json';
import zhCNInnoxPricing from '../locales/zh-CN/innox/pricing.json';
import zhCNInnoxSignIn from '../locales/zh-CN/innox/signIn.json';
import zhCNInnoxSignUp from '../locales/zh-CN/innox/signUp.json';
import zhCNInnoxForgotPassword from '../locales/zh-CN/innox/forgotPassword.json';
import zhCNInnoxAnalysis from '../locales/zh-CN/innox/analysis.json';
import zhCNInnoxPendingApproval from '../locales/zh-CN/innox/pendingApproval.json';


// 初始化 i18next
i18n.use(initReactI18next).init({
  resources: {
    en: {
      common: (enCommon as any).common || enCommon,
      landing: enLanding,
      auth: enAuth,
      innox: enInnox,
      'innox/charting': enInnoxCharting,
      'innox/trading': enInnoxTrading,
      'innox/dashboard': enInnoxDashboard,
      'innox/screener': enInnoxScreener,
      'innox/settings': enInnoxSettings,
      'innox/resources': enInnoxResources,
      'innox/userManagement': enInnoxUserManagement,
      'innox/copilot': enInnoxCopilot,
      'innox/pricing': enInnoxPricing,
      'innox/signIn': enInnoxSignIn,
      'innox/signUp': enInnoxSignUp,
      'innox/forgotPassword': enInnoxForgotPassword,
      'innox/analysis': enInnoxAnalysis,
      'innox/pendingApproval': enInnoxPendingApproval,
    },
    'zh-HK': {
      common: (zhHKCommon as any).common || zhHKCommon,
      landing: zhHKLanding,
      auth: zhHKAuth,
      innox: zhHKInnox,
      'innox/charting': zhHKInnoxCharting,
      'innox/trading': zhHKInnoxTrading,
      'innox/dashboard': zhHKInnoxDashboard,
      'innox/screener': zhHKInnoxScreener,
      'innox/settings': zhHKInnoxSettings,
      'innox/resources': zhHKInnoxResources,
      'innox/userManagement': zhHKInnoxUserManagement,
      'innox/copilot': zhHKInnoxCopilot,
      'innox/pricing': zhHKInnoxPricing,
      'innox/signIn': zhHKInnoxSignIn,
      'innox/signUp': zhHKInnoxSignUp,
      'innox/forgotPassword': zhHKInnoxForgotPassword,
      'innox/analysis': zhHKInnoxAnalysis,
      'innox/pendingApproval': zhHKInnoxPendingApproval,
    },

    'zh-CN': {
      common: (zhCNCommon as any).common || zhCNCommon,
      landing: zhCNLanding,
      auth: zhCNAuth,
      innox: zhCNInnox,
      'innox/charting': zhCNInnoxCharting,
      'innox/trading': zhCNInnoxTrading,
      'innox/dashboard': zhCNInnoxDashboard,
      'innox/screener': zhCNInnoxScreener,
      'innox/settings': zhCNInnoxSettings,
      'innox/resources': zhCNInnoxResources,
      'innox/userManagement': zhCNInnoxUserManagement,
      'innox/copilot': zhCNInnoxCopilot,
      'innox/pricing': zhCNInnoxPricing,
      'innox/signIn': zhCNInnoxSignIn,
      'innox/signUp': zhCNInnoxSignUp,
      'innox/forgotPassword': zhCNInnoxForgotPassword,
      'innox/analysis': zhCNInnoxAnalysis,
      'innox/pendingApproval': zhCNInnoxPendingApproval,
    }
  },
  lng: 'zh-HK',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  defaultNS: 'common',
  fallbackNS: ['common']
});

export default i18n; 