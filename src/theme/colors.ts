// Design System Specification: Color Palette & Frosted Glassmorphism Tokens
export const colors = {
  // Existing keys for backwards compatibility
  primaryNavy: '#0B1220',
  electricBlue: '#2563EB',
  skyBlue: '#3B82F6',
  skyBlueLight: '#38A4F7',
  cyanBlue: '#38A4F7',
  deepNavy: '#1D4ED8',
  sapphire: '#0A396E',
  background: '#F0F6FF',
  darkBackground: '#090D16',
  card: 'rgba(255, 255, 255, 0.90)',
  text: '#000000',
  secondaryText: 'rgba(0, 0, 0, 0.50)',
  border: 'rgba(226, 232, 240, 0.8)',
  borderLight: 'rgba(255, 255, 255, 0.95)',
  white: '#FFFFFF',

  // Status colors with translucent backgrounds
  success: '#059669',
  successBg: 'rgba(16, 185, 129, 0.12)',
  warning: '#D97706',
  warningBg: 'rgba(245, 158, 11, 0.12)',
  error: '#E11D48',
  danger: '#E11D48',
  dangerBg: 'rgba(244, 63, 94, 0.12)',
  resolved: 'rgba(226, 232, 240, 0.8)',

  // Typography hierarchy
  textHeading: '#000000',
  textBody: 'rgba(0, 0, 0, 0.75)',
  textCaption: 'rgba(0, 0, 0, 0.50)',

  // Glass tokens
  glass: {
    cardGradient: [
      'rgba(255, 255, 255, 0.66)',
      'rgba(241, 247, 255, 0.48)',
      'rgba(226, 240, 255, 0.56)',
    ] as const,
    cardBorder: 'rgba(255, 255, 255, 0.88)',
    cardShadow: 'rgba(37, 99, 235, 0.12)',
    activeGradient: [
      'rgba(232, 243, 255, 0.72)',
      'rgba(216, 234, 254, 0.52)',
      'rgba(255, 255, 255, 0.64)',
    ] as const,
    activeBorder: 'rgba(147, 197, 253, 0.85)',
    dockGradient: [
      'rgba(255, 255, 255, 0.28)',
      'rgba(226, 240, 255, 0.18)',
      'rgba(255, 255, 255, 0.26)',
    ] as const,
    dockBorder: 'rgba(255, 255, 255, 0.72)',
    inputBg: 'rgba(255, 255, 255, 0.70)',
    inputBorder: 'rgba(255, 255, 255, 0.90)',
  },
};

export const gradients = {
  primary: ['#2563EB', '#3B82F6'] as const,
  primaryButton: ['#2563EB', '#3B82F6'] as const,
  secondary: ['#1D4ED8', '#38A4F7'] as const,
  lightBackground: ['#F0F6FF', '#E9F2FE', '#F5F9FF'] as const,
  darkBackground: ['#090D16', '#0F172A', '#111827'] as const,
  cardBase: [
    'rgba(255, 255, 255, 0.66)',
    'rgba(241, 247, 255, 0.48)',
    'rgba(226, 240, 255, 0.56)',
  ] as const,
  cardActive: [
    'rgba(232, 243, 255, 0.72)',
    'rgba(216, 234, 254, 0.52)',
    'rgba(255, 255, 255, 0.64)',
  ] as const,
  dock: [
    'rgba(255, 255, 255, 0.34)',
    'rgba(226, 240, 255, 0.22)',
    'rgba(255, 255, 255, 0.30)',
  ] as const,
};

/**
 * Shared Resident-Portal glassmorphism web styles (frosted translucent gradients + crisp specular edge).
 */
export const residentGlassWeb = {
  floatingHeader: {
    backgroundImage:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.52) 0%, rgba(228, 241, 255, 0.32) 55%, rgba(255, 255, 255, 0.46) 100%)',
    backdropFilter: 'blur(20px) saturate(185%)',
    WebkitBackdropFilter: 'blur(20px) saturate(185%)',
    boxShadow:
      '0 8px 26px -6px rgba(37, 99, 235, 0.14), inset 0 1.5px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(147, 197, 253, 0.24)',
  },
  pageBanner: {
    backgroundImage:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.70) 0%, rgba(240, 247, 255, 0.56) 60%, rgba(226, 240, 255, 0.60) 100%)',
    backdropFilter: 'blur(22px) saturate(185%)',
    WebkitBackdropFilter: 'blur(22px) saturate(185%)',
    boxShadow: '0 10px 28px -8px rgba(37, 99, 235, 0.13), inset 0 1.5px 0 rgba(255, 255, 255, 0.96)',
  },
  glassCard: {
    backgroundImage:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.66) 0%, rgba(241, 247, 255, 0.48) 55%, rgba(228, 241, 255, 0.54) 100%)',
    backdropFilter: 'blur(22px) saturate(185%)',
    WebkitBackdropFilter: 'blur(22px) saturate(185%)',
    boxShadow:
      '0 14px 34px -8px rgba(37, 99, 235, 0.13), 0 4px 10px -2px rgba(15, 23, 42, 0.04), inset 0 1.5px 0 rgba(255, 255, 255, 0.95)',
  },
  glassStatWhite: {
    backgroundImage:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.72) 0%, rgba(244, 248, 255, 0.54) 55%, rgba(232, 242, 255, 0.52) 100%)',
    backdropFilter: 'blur(22px) saturate(185%)',
    WebkitBackdropFilter: 'blur(22px) saturate(185%)',
    boxShadow: '0 12px 30px -8px rgba(37, 99, 235, 0.13), inset 0 1.5px 0 rgba(255, 255, 255, 0.96)',
  },
  glassStatBlue: {
    backgroundImage:
      'linear-gradient(145deg, rgba(228, 241, 255, 0.70) 0%, rgba(214, 232, 254, 0.50) 55%, rgba(255, 255, 255, 0.64) 100%)',
    backdropFilter: 'blur(22px) saturate(185%)',
    WebkitBackdropFilter: 'blur(22px) saturate(185%)',
    boxShadow: '0 12px 30px -8px rgba(29, 78, 216, 0.16), inset 0 1.5px 0 rgba(255, 255, 255, 0.94)',
  },
  glassDock: {
    backgroundImage:
      'linear-gradient(135deg, rgba(255, 255, 255, 0.46) 0%, rgba(226, 240, 255, 0.30) 50%, rgba(255, 255, 255, 0.44) 100%)',
    backdropFilter: 'blur(20px) saturate(185%)',
    WebkitBackdropFilter: 'blur(20px) saturate(185%)',
    boxShadow:
      '0 12px 32px -6px rgba(30, 58, 138, 0.18), inset 0 1.5px 1px rgba(255, 255, 255, 0.94), inset 0 -1px 1px rgba(147, 197, 253, 0.30)',
  },
  glassModal: {
    backgroundImage:
      'linear-gradient(155deg, rgba(255, 255, 255, 0.88) 0%, rgba(238, 246, 255, 0.78) 55%, rgba(255, 255, 255, 0.86) 100%)',
    backdropFilter: 'blur(26px) saturate(185%)',
    WebkitBackdropFilter: 'blur(26px) saturate(185%)',
    boxShadow: '0 24px 54px -12px rgba(30, 58, 138, 0.24), inset 0 1.5px 1px rgba(255, 255, 255, 0.96)',
  },
};
