'use client';
import { ButtonProps } from '@chakra-ui/react';
import NextLink from 'next/link';
import { Button } from '@chakra-ui/react';

type LinkProps = ButtonProps & {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
};

function Link({ href, children, ...props }: LinkProps) {
  return (
    <NextLink href={href}>
      <Button
        bg="none"
        _hover={{ bg: 'none' }}
        textAlign="start"
        maxW="max-content"
        mx="unset"
        px="0px"
        h="max-content"
        {...props}
      >
        {children}
      </Button>
    </NextLink>
  );
}

export default Link;
