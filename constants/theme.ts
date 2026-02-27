export const Colors = {
  // Medical Trust Palette
  clinicalWhite: '#F8FAFB',
  cadetBlue: '#4A7B9D',
  cadetBlueDark: '#3A6180',
  cadetBlueLight: '#6B9DBF',
  mintGreen: '#52B788',
  mintGreenLight: '#D8F3DC',
  coralRed: '#E85D4A',
  coralRedLight: '#FFE8E6',

  // New: Emergency Red & Sunshine Yellow
  emergencyRed: '#D32F2F',
  emergencyRedLight: '#FFEBEE',
  emergencyRedDark: '#B71C1C',
  sunshineYellow: '#F9A825',
  sunshineYellowLight: '#FFF8E1',
  sunshineYellowDark: '#F57F17',

  // Neutrals
  background: '#F0F4F8',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  cardBorder: '#E2EAF0',

  // Text
  textPrimary: '#1A2332',
  textSecondary: '#6B7A8D',
  textTertiary: '#A0AEBF',
  textOnDark: '#FFFFFF',

  // Status
  expired: '#E85D4A',
  expiringSoon: '#F9A825',
  safe: '#52B788',
  critical: '#D32F2F',

  // Divider
  divider: '#EEF2F7',
  shadow: 'rgba(26, 35, 50, 0.08)',
};

export const Typography = {
  // Inter / System font fallback
  fontFamily: {
    regular: 'System',
    medium: 'System',
    bold: 'System',
  },

  sizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 28,
    xxxl: 34,
  },

  weights: {
    regular: '400' as const,
    medium: '500' as const,
    semiBold: '600' as const,
    bold: '700' as const,
    extraBold: '800' as const,
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
};

export const Shadows = {
  sm: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  lg: {
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
};
