'use client';
/* eslint-disable */

// chakra imports
import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Box,
  Flex,
  HStack,
  Text,
  List,
  Icon,
  ListItem,
  useColorModeValue,
} from '@chakra-ui/react';
// Assets
import { FaCircle } from 'react-icons/fa';
import NavLink from 'components/link/NavLink';
import { IRoute } from 'types/navigation';
import { PropsWithChildren, useCallback } from 'react';
import { usePathname } from 'next/navigation';

export function SidebarLinks(props: { routes: IRoute[]; [x: string]: any }) {
  const pathname = usePathname();
  //   Chakra color mode
  let activeColor = useColorModeValue('#1B2559', 'white');
  let inactiveColor = useColorModeValue(
    'secondaryGray.600',
    'secondaryGray.600',
  );
  let activeIcon = useColorModeValue('brand.500', 'white');
  const activeBg = useColorModeValue('linear-gradient(180deg, #7A2FF6 0%, #6B2CE2 100%)', 'whiteAlpha.300');
  const hoverBg = useColorModeValue('rgba(122,47,246,0.08)', 'whiteAlpha.50');
  const itemShadow = useColorModeValue(
    '45px 76px 113px 7px rgba(112, 144, 176, 0.08)',
    'unset',
  );

  const { routes, hovered, mini } = props;

  // verifies if routeName is the one active (in browser input)
  const activeRoute = useCallback(
    (routeName: string) => {
      const norm = (s: string) => (s || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
      const p = norm(pathname || '');
      const r = norm(routeName || '');
      const full = r.startsWith('/innox') ? r : norm('/innox' + r);
      const isMatch = (base: string) => p === base || p.startsWith(base + '/');
      return isMatch(r) || isMatch(full);
    },
    [pathname],
  );

  const routeKey = (r: IRoute) => (String(r?.layout || '') + String(r?.path || '')).toLowerCase();

  // this function creates the links and collapses that appear in the sidebar (left menu)
  const createLinks = (routes: IRoute[]) => {
    return routes.map((route, key) => {
      const isAct = activeRoute(routeKey(route));
      if (route.collapse) {
        return (
          <Accordion allowToggle key={key}>
            <AccordionItem maxW="100%" border="none" key={key}>
              <AccordionButton
                display="flex"
                alignItems="center"
                justifyContent="center"
                _hover={{ bg: 'unset' }}
                _focus={{ boxShadow: 'none' }}
                borderRadius="10px"
                w={{ sm: '100%', xl: '100%', '2xl': '95%' }}
                px={route.icon ? null : '0px'}
                py="0px"
                bg={'transparent'}
                ms={0}
              >
                {route.icon ? (
                  <Flex
                    align="center"
                    justifyContent={
                      mini === false
                        ? 'space-between'
                        : mini === true && hovered === true
                        ? 'space-between'
                        : 'center'
                    }
                    w="100%"
                    bg={isAct ? activeBg : 'transparent'}
                    borderRadius="10px"
                    border={'1px solid'}
                    borderColor={isAct ? 'brand.500' : 'transparent'}
                    boxShadow={isAct ? itemShadow : 'none'}
                    px="20px"
                    h="63px"
                    _hover={{ bg: isAct ? activeBg : hoverBg, borderColor: isAct ? 'brand.500' : 'brand.300' }}
                    transition="background 0.2s ease"
                  >
                    <HStack mb="6px" spacing={isAct ? '22px' : '26px'}>
                      <Flex w="100%" alignItems="center" justifyContent="center">
                        <Box color={isAct ? activeIcon : inactiveColor} me={mini ? (hovered ? '12px' : '0px') : '12px'} mt="6px">
                          {route.icon}
                        </Box>
                        <Text
                          display={mini === false ? 'block' : mini === true && hovered === true ? 'block' : 'none'}
                          me="auto"
                          color={isAct ? activeColor : 'secondaryGray.600'}
                          fontWeight="600"
                          fontSize="13px"
                        >
                          {route.name}
                        </Text>
                      </Flex>
                    </HStack>
                    <AccordionIcon
                      display={mini === false ? 'block' : mini === true && hovered === true ? 'block' : 'none'}
                      ms="auto"
                      color={'secondaryGray.600'}
                      transform={route.icon ? null : 'translateX(-70%)'}
                    />
                  </Flex>
                ) : (
                  <Flex pt="0px" pb="10px" justify={'center'} alignItems="center" w="100%">
                    <HStack spacing={isAct ? '22px' : '26px'} ps={mini === false ? '34px' : mini === true && hovered === true ? '34px' : '0px'}>
                      <Text me="auto" color={isAct ? activeColor : inactiveColor} fontWeight="500" fontSize="sm">
                        {mini === false ? route.name : mini === true && hovered === true ? route.name : route.name[0]}
                      </Text>
                    </HStack>
                    <AccordionIcon display={mini === false ? 'block' : mini === true && hovered === true ? 'block' : 'none'} ms="auto" color={'secondaryGray.600'} transform={null} />
                  </Flex>
                )}
              </AccordionButton>
              <AccordionPanel
                display={mini === false ? 'block' : mini === true && hovered === true ? 'block' : 'flex'}
                justifyContent="center"
                alignItems="center"
                flexDirection={'column'}
                pe={route.icon ? '14px !important' : '0px'}
                py="0px"
                ps={route.icon ? '14px !important' : '8px'}
              >
                <List>
                  {route.icon ? createLinks(route.items) : createAccordionLinks(route.items)}
                </List>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        );
      } else {
        return (
          <>
            <NavLink href={route.layout + route.path}>
              {route.icon ? (
                <Flex
                  align="center"
                  justifyContent="space-between"
                  w="100%"
                  ps="17px"
                  mb="0px"
                  bg={isAct ? activeBg : 'transparent'}
                  borderRadius="10px"
                  boxShadow={isAct ? itemShadow : 'none'}
                  px="20px"
                  h="63px"
                  _hover={{ bg: isAct ? activeBg : hoverBg }}
                  transition="background 0.2s ease"
                >
                  <HStack mb="6px" spacing={isAct ? '22px' : '26px'}>
                    <Flex w="100%" alignItems="center" justifyContent="center">
                      <Box color={isAct ? activeIcon : inactiveColor} me="12px" mt="6px">
                        {route.icon}
                      </Box>
                      <Text me="auto" color={isAct ? activeColor : 'secondaryGray.600'} fontWeight="600" fontSize="13px">
                        {mini === false ? route.name : mini === true && hovered === true ? route.name : route.name[0]}
                      </Text>
                    </Flex>
                  </HStack>
                </Flex>
              ) : (
                <ListItem ms={null} key={key}>
                  <Flex
                    ps={mini === false ? '34px' : mini === true && hovered === true ? '34px' : '0px'}
                    alignItems="center"
                    mb="8px"
                    bg={isAct ? activeBg : 'transparent'}
                    borderRadius="10px"
                    boxShadow={isAct ? itemShadow : 'none'}
                    h="63px"
                    _hover={{ bg: isAct ? activeBg : hoverBg }}
                  >
                    <Text color={isAct ? activeColor : inactiveColor} fontWeight="500" fontSize="sm">
                      {mini === false ? route.name : mini === true && hovered === true ? route.name : route.name[0]}
                    </Text>
                  </Flex>
                </ListItem>
              )}
            </NavLink>
          </>
        );
      }
    });
  };

  // this function creates the links from the secondary accordions (for example auth -> sign-in -> default)
  const createAccordionLinks = (routes: IRoute[]) => {
    return routes.map((route: IRoute, key: number) => {
      const isAct = activeRoute(routeKey(route));
      return (
        <NavLink href={route.layout + route.path}>
          <ListItem
            ms={mini === false ? '28px' : mini === true && hovered === true ? '28px' : '0px'}
            display="flex"
            alignItems="center"
            mb="10px"
            key={key}
          >
            <Icon w="6px" h="6px" me="8px" as={FaCircle} color={activeIcon} />
            <Text
              color={isAct ? activeColor : inactiveColor}
              fontWeight={isAct ? 'bold' : 'normal'}
              fontSize="sm"
            >
              {mini === false ? route.name : mini === true && hovered === true ? route.name : route.name[0]}
            </Text>
          </ListItem>
        </NavLink>
      );
    });
  };
  //  BRAND
  return <>{createLinks(routes)}</>;
}

export default SidebarLinks;
