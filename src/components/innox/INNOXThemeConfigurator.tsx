'use client';
// Chakra Imports
import {
  Button,
  Badge,
  Box,
  Flex,
  Icon,
  Text,
  Image,
  useColorModeValue,
  useColorMode,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  useDisclosure,
  SimpleGrid,
} from '@chakra-ui/react';
import { useEffect, useState, useContext } from 'react';
import { ConfiguratorContext } from 'contexts/ConfiguratorContext';
import { useTranslation } from 'react-i18next';
import Light from '/public/img/layout/Light.png';
import Dark from '/public/img/layout/Dark.png';
import ContrastBlock from '/public/img/layout/ContrastBlock.png';
import ContrastBlockDark from '/public/img/layout/ContrastBlockDark.png';
import Contrast from '/public/img/layout/Contrast.png';
import ContrastDark from '/public/img/layout/ContrastDark.png';
import DefaultSidebar from '/public/img/layout/DefaultSidebar.png';
import DefaultSidebarDark from '/public/img/layout/DefaultSidebarDark.png';
import MiniSidebar from '/public/img/layout/MiniSidebar.png';
import MiniSidebarDark from '/public/img/layout/MiniSidebarDark.png';
import ConfiguratorLogo from '/public/img/layout/ConfiguratorLogo.png';
// Assets
import {
  MdSettings,
  MdFullscreen,
  MdOutlineFullscreenExit,
  MdRefresh,
} from 'react-icons/md';
import { HSeparator } from 'components/separator/Separator';

export default function INNOXThemeConfigurator() {
  const { t } = useTranslation();
  const context = useContext(ConfiguratorContext);
  const { theme, setTheme, mini, setMini, contrast, setContrast } = context;
  const { colorMode, toggleColorMode } = useColorMode();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [active, setActive] = useState('Purple');

  // Chakra Color Mode
  const resetTheme = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#7C3AED',
          600: '#6D28D9',
          700: '#5B21B6',
          800: '#4C1D95',
          900: '#3B0764',
        },
        brandScheme: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#7C3AED',
          600: '#6D28D9',
          700: '#5B21B6',
          800: '#4C1D95',
          900: '#3B0764',
        },
        brandTabs: {
          50: '#F5F3FF',
          100: '#EDE9FE',
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#7C3AED',
          600: '#6D28D9',
          700: '#5B21B6',
          800: '#4C1D95',
          900: '#3B0764',
        },
        background: {
          100: '#FFFFFF',
          900: '#0b1437',
        },
      },
    };
    setTheme(newTheme);
    setActive('Purple');
  };

  const changeThemeGreen = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#E1FFF4',
          100: '#BDFFE7',
          200: '#7BFECE',
          300: '#39FEB6',
          400: '#01F99E',
          500: '#01B574',
          600: '#01935D',
          700: '#016B44',
          800: '#00472D',
          900: '#002417',
        },
        brandScheme: {
          50: '#E1FFF4',
          100: '#BDFFE7',
          200: '#7BFECE',
          300: '#39FEB6',
          400: '#01F99E',
          500: '#01B574',
          600: '#01935D',
          700: '#016B44',
          800: '#00472D',
          900: '#002417',
        },
        brandTabs: {
          50: '#E1FFF4',
          100: '#BDFFE7',
          200: '#7BFECE',
          300: '#39FEB6',
          400: '#01F99E',
          500: '#01B574',
          600: '#01935D',
          700: '#016B44',
          800: '#00472D',
          900: '#002417',
        },
      },
    };
    setTheme(newTheme);
    setActive('Green');
  };

  const changeThemeOrange = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#FFF7EB',
          100: '#FFF1DB',
          200: '#FFE2B8',
          300: '#FFD28F',
          400: '#FFC46B',
          500: '#FFB547',
          600: '#FF9B05',
          700: '#C27400',
          800: '#855000',
          900: '#422800',
          950: '#1F1200',
        },
        brandScheme: {
          50: '#FFF7EB',
          100: '#FFF1DB',
          200: '#FFE2B8',
          300: '#FFD28F',
          400: '#FFC46B',
          500: '#FFB547',
          600: '#FF9B05',
          700: '#C27400',
          800: '#855000',
          900: '#422800',
          950: '#1F1200',
        },
        brandTabs: {
          50: '#FFF7EB',
          100: '#FFF1DB',
          200: '#FFE2B8',
          300: '#FFD28F',
          400: '#FFC46B',
          500: '#FFB547',
          600: '#FF9B05',
          700: '#C27400',
          800: '#855000',
          900: '#422800',
          950: '#1F1200',
        },
      },
    };
    setTheme(newTheme);
    setActive('Orange');
  };

  const changeThemeRed = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#FCE8E8',
          100: '#FAD1D1',
          200: '#F4A4A4',
          300: '#EF7676',
          400: '#EA4848',
          500: '#E31A1A',
          600: '#B71515',
          700: '#891010',
          800: '#5B0B0B',
          900: '#2E0505',
          950: '#170303',
        },
        brandScheme: {
          50: '#FCE8E8',
          100: '#FAD1D1',
          200: '#F4A4A4',
          300: '#EF7676',
          400: '#EA4848',
          500: '#E31A1A',
          600: '#B71515',
          700: '#891010',
          800: '#5B0B0B',
          900: '#2E0505',
          950: '#170303',
        },
        brandTabs: {
          50: '#FCE8E8',
          100: '#FAD1D1',
          200: '#F4A4A4',
          300: '#EF7676',
          400: '#EA4848',
          500: '#E31A1A',
          600: '#B71515',
          700: '#891010',
          800: '#5B0B0B',
          900: '#2E0505',
          950: '#170303',
        },
      },
    };
    setTheme(newTheme);
    setActive('Red');
  };

  const changeThemeBlue = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#EBEFFF',
          100: '#D6DFFF',
          200: '#ADBFFF',
          300: '#8AA3FF',
          400: '#6183FF',
          500: '#3965FF',
          600: '#0036FA',
          700: '#0029BD',
          800: '#001B7A',
          900: '#000D3D',
          950: '#00071F',
        },
        brandScheme: {
          50: '#EBEFFF',
          100: '#D6DFFF',
          200: '#ADBFFF',
          300: '#8AA3FF',
          400: '#6183FF',
          500: '#3965FF',
          600: '#0036FA',
          700: '#0029BD',
          800: '#001B7A',
          900: '#000D3D',
          950: '#00071F',
        },
        brandTabs: {
          50: '#EBEFFF',
          100: '#D6DFFF',
          200: '#ADBFFF',
          300: '#8AA3FF',
          400: '#6183FF',
          500: '#3965FF',
          600: '#0036FA',
          700: '#0029BD',
          800: '#001B7A',
          900: '#000D3D',
          950: '#00071F',
        },
      },
    };
    setTheme(newTheme);
    setActive('Blue');
  };

  const changeThemeTeal = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        brand: {
          50: '#EBFAF8',
          100: '#D7F4F2',
          200: '#AAE9E4',
          300: '#82DED6',
          400: '#59D4C9',
          500: '#33C3B7',
          600: '#299E94',
          700: '#1F756E',
          800: '#144D48',
          900: '#0B2826',
          950: '#051413',
        },
        brandScheme: {
          50: '#EBFAF8',
          100: '#D7F4F2',
          200: '#AAE9E4',
          300: '#82DED6',
          400: '#59D4C9',
          500: '#33C3B7',
          600: '#299E94',
          700: '#1F756E',
          800: '#144D48',
          900: '#0B2826',
          950: '#051413',
        },
        brandTabs: {
          50: '#EBFAF8',
          100: '#D7F4F2',
          200: '#AAE9E4',
          300: '#82DED6',
          400: '#59D4C9',
          500: '#33C3B7',
          600: '#299E94',
          700: '#1F756E',
          800: '#144D48',
          900: '#0B2826',
          950: '#051413',
        },
      },
    };
    setTheme(newTheme);
    setActive('Teal');
  };

  const changeBgDefault = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        background: {
          100: '#FFFFFF',
          900: '#0b1437',
        },
      },
    };
    setTheme(newTheme);
    setContrast(false);
  };

  const changeBgContrast = () => {
    const newTheme = {
      ...theme,
      colors: {
        ...theme.colors,
        background: {
          100: '#FFFFFF',
          900: '#000000',
        },
      },
    };
    setTheme(newTheme);
    setContrast(true);
  };

  const bgButton = useColorModeValue('white', 'navy.700');
  const borderButton = useColorModeValue('secondaryGray.100', 'whiteAlpha.200');
  const activeShadow = useColorModeValue(
    '0px 18px 40px rgba(112, 144, 176, 0.22)',
    'none',
  );
  const settingsIconColor = useColorModeValue('gray.500', 'white');
  const panelBg = useColorModeValue('white', 'navy.800');
  const titleColor = useColorModeValue('gray.800', 'white');

  return (
    <>
      <Button
        variant="no-hover"
        bg="transparent"
        p="0px"
        minW="unset"
        minH="unset"
        h="18px"
        w="max-content"
        onClick={onOpen}
      >
        <Icon as={MdSettings} color={settingsIconColor} />
      </Button>

      {isOpen && (
        <>
          <Box
            position="fixed"
            top="0"
            left="0"
            right="0"
            bottom="0"
            bg="blackAlpha.600"
            zIndex={1300}
            onClick={onClose}
          />
          <Box
            position="fixed"
            top="0"
            right="0"
            w="285px"
            h="100vh"
            bg={bgButton}
            zIndex={1400}
            boxShadow="lg"
          >
            <Flex
              direction="column"
              pt="50px"
              pb="30px"
              px="20px"
              bg={panelBg}
              borderRadius="30px"
              maxW="285px"
              h="100%"
            >
              <Flex justify="space-between" align="center" mb="20px">
                              <Text
                fontSize="lg"
                fontWeight="bold"
                color={titleColor}
              >
                {t('innox:theme.title')}
              </Text>
                <Button
                  variant="no-hover"
                  bg="transparent"
                  p="0px"
                  minW="unset"
                  minH="unset"
                  h="18px"
                  w="max-content"
                  onClick={onClose}
                >
                  <Icon as={MdOutlineFullscreenExit} color="gray.500" />
                </Button>
              </Flex>

              <Box>
                <Text fontSize="md" fontWeight="600" mb="15px" color={titleColor}>
                  {t('innox:theme.colorTheme')}
                </Text>
                <SimpleGrid columns={2} spacing="10px">
                  <Button
                    h="40px"
                    bg={active === 'Purple' ? 'brand.500' : 'transparent'}
                    color={active === 'Purple' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Purple' ? 'brand.500' : borderButton}
                    onClick={resetTheme}
                    _hover={{ bg: active === 'Purple' ? 'brand.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.purple')}
                  </Button>
                  <Button
                    h="40px"
                    bg={active === 'Green' ? 'green.500' : 'transparent'}
                    color={active === 'Green' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Green' ? 'green.500' : borderButton}
                    onClick={changeThemeGreen}
                    _hover={{ bg: active === 'Green' ? 'green.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.green')}
                  </Button>
                  <Button
                    h="40px"
                    bg={active === 'Orange' ? 'orange.500' : 'transparent'}
                    color={active === 'Orange' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Orange' ? 'orange.500' : borderButton}
                    onClick={changeThemeOrange}
                    _hover={{ bg: active === 'Orange' ? 'orange.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.orange')}
                  </Button>
                  <Button
                    h="40px"
                    bg={active === 'Red' ? 'red.500' : 'transparent'}
                    color={active === 'Red' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Red' ? 'red.500' : borderButton}
                    onClick={changeThemeRed}
                    _hover={{ bg: active === 'Red' ? 'red.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.red')}
                  </Button>
                  <Button
                    h="40px"
                    bg={active === 'Blue' ? 'blue.500' : 'transparent'}
                    color={active === 'Blue' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Blue' ? 'blue.500' : borderButton}
                    onClick={changeThemeBlue}
                    _hover={{ bg: active === 'Blue' ? 'blue.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.blue')}
                  </Button>
                  <Button
                    h="40px"
                    bg={active === 'Teal' ? 'teal.500' : 'transparent'}
                    color={active === 'Teal' ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={active === 'Teal' ? 'teal.500' : borderButton}
                    onClick={changeThemeTeal}
                    _hover={{ bg: active === 'Teal' ? 'teal.500' : 'gray.100' }}
                  >
                    {t('innox:theme.colors.teal')}
                  </Button>
                </SimpleGrid>
              </Box>

              <HSeparator my="20px" />

              <Box>
                <Text fontSize="md" fontWeight="600" mb="15px" color={titleColor}>
                  {t('innox:theme.backgroundContrast')}
                </Text>
                <SimpleGrid columns={2} spacing="10px">
                  <Button
                    h="40px"
                    bg={!contrast ? 'brand.500' : 'transparent'}
                    color={!contrast ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={!contrast ? 'brand.500' : borderButton}
                    onClick={changeBgDefault}
                    _hover={{ bg: !contrast ? 'brand.500' : 'gray.100' }}
                  >
                    {t('innox:theme.contrast.default')}
                  </Button>
                  <Button
                    h="40px"
                    bg={contrast ? 'brand.500' : 'transparent'}
                    color={contrast ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={contrast ? 'brand.500' : borderButton}
                    onClick={changeBgContrast}
                    _hover={{ bg: contrast ? 'brand.500' : 'gray.100' }}
                  >
                    {t('innox:theme.contrast.high')}
                  </Button>
                </SimpleGrid>
              </Box>

              <HSeparator my="20px" />

              <Box>
                <Text fontSize="md" fontWeight="600" mb="15px" color={titleColor}>
                  {t('innox:theme.sidebarMode')}
                </Text>
                <SimpleGrid columns={2} spacing="10px">
                  <Button
                    h="40px"
                    bg={!mini ? 'brand.500' : 'transparent'}
                    color={!mini ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={!mini ? 'brand.500' : borderButton}
                    onClick={() => setMini(false)}
                    _hover={{ bg: !mini ? 'brand.500' : 'gray.100' }}
                  >
                    {t('innox:theme.sidebar.expanded')}
                  </Button>
                  <Button
                    h="40px"
                    bg={mini ? 'brand.500' : 'transparent'}
                    color={mini ? 'white' : 'gray.500'}
                    border="1px solid"
                    borderColor={mini ? 'brand.500' : borderButton}
                    onClick={() => setMini(true)}
                    _hover={{ bg: mini ? 'brand.500' : 'gray.100' }}
                  >
                    {t('innox:theme.sidebar.collapsed')}
                  </Button>
                </SimpleGrid>
              </Box>

              <HSeparator my="20px" />

              <Box>
                <Text fontSize="md" fontWeight="600" mb="15px" color={titleColor}>
                  {t('innox:theme.displayMode')}
                </Text>
                <Button
                  variant="brand"
                  onClick={toggleColorMode}
                  w="100%"
                  h="40px"
                >
                  {colorMode === 'light' ? t('innox:theme.display.lightMode') : t('innox:theme.display.darkMode')}
                </Button>
              </Box>

              <HSeparator my="20px" />

              <Button
                variant="outline"
                onClick={resetTheme}
                leftIcon={<Icon as={MdRefresh} />}
                w="100%"
                h="40px"
              >
                {t('innox:theme.resetTheme')}
              </Button>
            </Flex>
          </Box>
        </>
      )}
    </>
  );
} 