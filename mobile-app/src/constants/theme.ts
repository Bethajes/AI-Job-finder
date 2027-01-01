/** The same colours as the web dashboards. */
export const colors = {
  primary: '#0F766E',
  primaryDark: '#115E59',
  primaryLight: '#E6F4F1',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#5B6779',
  border: '#E2E8F0',
  error: '#B42318',
  errorLight: '#FDECEA',
  warning: '#92400E',
  warningLight: '#FEF3C7',
  success: '#166534',
  successLight: '#DCFCE7',
  white: '#FFFFFF',
  backdrop: 'rgba(15, 23, 42, 0.5)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const fontSize = {
  sm: 13,
  md: 15,
  lg: 17,
  xl: 22,
  xxl: 28,
} as const;

export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
} as const;
