import { useWindowDimensions } from 'react-native';
import { ViewportCategory } from '../types';

export interface ResponsiveInfo {
  width: number;
  height: number;
  category: ViewportCategory;
  isMobile: boolean;
  isSmallMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
}

export function useResponsive(): ResponsiveInfo {
  const { width, height } = useWindowDimensions();

  const isDesktop = width >= 1024;
  const isTablet = width >= 768 && width < 1024;
  const isMobile = width < 768;
  const isSmallMobile = width < 360;

  const category: ViewportCategory = isDesktop
    ? 'desktop'
    : isTablet
      ? 'tablet'
      : 'mobile';

  return {
    width,
    height,
    category,
    isMobile,
    isSmallMobile,
    isTablet,
    isDesktop,
  };
}
