'use client';
import { Button, ButtonProps } from '@chakra-ui/react';
import NextLink from 'next/link';

type LinkButtonProps = ButtonProps & {
  href: string;
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
};

export default function LinkButton({
  href,
  children,
  prefetch = true,
  ...props
}: LinkButtonProps) {
  return (
    <NextLink href={href} prefetch={prefetch}>
      <Button {...props}>
        {children}
      </Button>
    </NextLink>
  );
}
