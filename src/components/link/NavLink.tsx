'use client';
import NextLink from 'next/link';
import {
  CSSProperties,
  PropsWithChildren,
  useMemo,
  MouseEvent,
} from 'react';

export type NavLinkProps = 
  PropsWithChildren & {
    styles?: CSSProperties;
    borderRadius?: number | string;
    href: string | { pathname: string; query?: any };
    prefetch?: boolean;
    replace?: boolean;
    scroll?: boolean;
    shallow?: boolean;
  };

function NavLink({ children, styles, borderRadius, ...props }: NavLinkProps) {
  const memoizedStyles = useMemo(
    () => ({
      borderRadius: borderRadius || 0,
      ...styles,
    }),
    [borderRadius, styles]
  );

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // 關閉可能打開的抽屜/彈層，避免遮擋新頁內容
    try {
      document.querySelectorAll('[data-overlay], .chakra-portal').forEach((el)=>{
        // 盡量觸發關閉
        if ((el as any).click) (el as any).click();
      });
    } catch {}
    // 滾動到頂，避免保持舊頁滾動位置
    try { window.scrollTo({ top: 0, behavior: 'instant' as any }); } catch {}
  };

  return (
    <NextLink style={memoizedStyles} onClick={handleClick} prefetch={props.prefetch} replace={props.replace ?? false} scroll={props.scroll ?? true} shallow={props.shallow ?? false} href={props.href as any}>
      {children}
    </NextLink>
  );
}

export default NavLink;
