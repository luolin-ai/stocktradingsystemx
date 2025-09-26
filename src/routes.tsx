import React from 'react';

// Chakra imports
import { Icon } from '@chakra-ui/react';

// Icons
import {
  MdHome,
  MdLock,
  MdOutlineShoppingCart,
  MdAnalytics,
  MdShowChart,
  MdCurrencyExchange,
  MdScreenSearchDesktop,
  MdSmartToy,
  MdLibraryBooks,
  MdPeople,
  MdSettings,
  MdPayment,
} from 'react-icons/md';

// Auth Imports
import { IRoute } from 'types/navigation';

// Admin Routes
const routes: IRoute[] = [
  {
    name: 'Main Dashboard',
    layout: '/admin/dashboards',
    path: '/default',
    icon: <Icon as={MdHome} width='20px' height='20px' color='inherit' />,
    component: <div>Dashboard</div>,
  },
  {
    name: 'NFT Marketplace',
    layout: '/admin/nfts',
    path: '/marketplace',
    icon: (
      <Icon
        as={MdOutlineShoppingCart}
        width='20px'
        height='20px'
        color='inherit'
      />
    ),
    component: <div>NFT Marketplace</div>,
    secondary: true,
  },
  {
    name: 'Data Tables',
    layout: '/admin/main',
    icon: <Icon as={MdHome} width='20px' height='20px' color='inherit' />,
    path: '/data-tables',
    component: <div>Data Tables</div>,
  },
  {
    name: 'Profile',
    layout: '/admin/main',
    path: '/profile',
    icon: <Icon as={MdHome} width='20px' height='20px' color='inherit' />,
    component: <div>Profile</div>,
  },
  {
    name: 'Sign In',
    layout: '/auth',
    path: '/sign-in',
    icon: <Icon as={MdLock} width='20px' height='20px' color='inherit' />,
    component: <div>Sign In</div>,
  },
  {
    name: 'RTL Admin',
    layout: '/rtl',
    path: '/rtl-default',
    icon: <Icon as={MdHome} width='20px' height='20px' color='inherit' />,
    component: <div>RTL</div>,
  },
];

// INNOX routes
const innoxRoutes = [
  {
    name: 'Dashboard',
    layout: '/innox',
    path: '/dashboard',
    icon: <Icon as={MdHome} width='20px' height='20px' color='inherit' />,
    component: null, // 使用Next.js的路由系統，不需要在這裡指定組件
  },
  {
    name: 'Analysis',
    layout: '/innox',
    path: '/analysis',
    icon: <Icon as={MdAnalytics} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Charting',
    layout: '/innox',
    path: '/charting',
    icon: <Icon as={MdShowChart} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Trading',
    layout: '/innox',
    path: '/trading',
    icon: <Icon as={MdCurrencyExchange} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Screener',
    layout: '/innox',
    path: '/screener',
    icon: <Icon as={MdScreenSearchDesktop} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Copilot',
    layout: '/innox',
    path: '/copilot',
    icon: <Icon as={MdSmartToy} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Resources',
    layout: '/innox',
    path: '/resources',
    icon: <Icon as={MdLibraryBooks} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'User Management',
    layout: '/innox',
    path: '/user-management',
    icon: <Icon as={MdPeople} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Settings',
    layout: '/innox',
    path: '/settings',
    icon: <Icon as={MdSettings} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Pricing',
    layout: '/innox',
    path: '/pricing',
    icon: <Icon as={MdPayment} width='20px' height='20px' color='inherit' />,
    component: null,
  },
  {
    name: 'Sign In',
    layout: '/innox',
    path: '/sign-in',
    icon: <Icon as={MdLock} width='20px' height='20px' color='inherit' />,
    component: null,
    secondary: true,
  },
  {
    name: 'Sign Up',
    layout: '/innox',
    path: '/sign-up',
    icon: <Icon as={MdLock} width='20px' height='20px' color='inherit' />,
    component: null,
    secondary: true,
  },
  {
    name: 'Forgot Password',
    layout: '/innox',
    path: '/forgot-password',
    icon: <Icon as={MdLock} width='20px' height='20px' color='inherit' />,
    component: null,
    secondary: true,
  },
];

export { routes as default, innoxRoutes };
