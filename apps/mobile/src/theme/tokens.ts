import type { TextStyle, ViewStyle } from 'react-native';

/*
 * Tokens de DESIGN.md y de apps/web/app/globals.css. Los nombres siguen
 * los de la web para que ambos clientes hablen el mismo idioma.
 */
export const colors = {
  surface: '#faf9f6',
  surfaceContainerLowest: '#ffffff',
  surfaceContainerLow: '#f4f3f0',
  surfaceContainer: '#efeeeb',
  surfaceContainerHigh: '#e9e8e5',
  onSurface: '#1a1c1a',
  onSurfaceVariant: '#43474a',
  outline: '#73787b',
  outlineVariant: '#c3c7ca',

  primary: '#1d2b33',
  onPrimary: '#ffffff',
  primaryContainer: '#334149',
  primaryFixed: '#d6e5ef',
  onPrimaryFixedVariant: '#3b4951',

  secondary: '#4e635b',
  secondaryContainer: '#d0e8dd',
  onSecondaryContainer: '#536960',
  secondaryFixedDim: '#b4ccc1',
  onSecondaryFixedVariant: '#364b43',

  tertiaryFixed: '#f9dec4',
  tertiaryFixedDim: '#dbc2a8',
  onTertiaryFixedVariant: '#554331',

  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',

  canvas: '#f8f7f4',
  panel: '#ffffff',
  border: '#e7e4df',
  borderStrong: '#dcd8d2',
  borderSubtle: '#efece6',

  action: '#334149',
  actionPressed: '#263238',
  hoverSurface: '#f5f3ef',
  hoverMuted: '#efece6',
  muted: '#58636a',
  placeholder: '#9da5a8',
  textSubtle: '#7e878c',
  inputBorder: '#ddd9d2',
  checkboxBorder: '#c8c4bd',
  sage: '#6c8279',
  sageSoft: '#99aaa1',
  clay: '#8a7e72',

  attention: '#9e7154',
  inProgress: '#587285',
  resolved: '#5b7e6f',

  chipInReview: '#e3f3ea',
  chipInReviewBorder: '#b9dcc8',
  chipInReviewText: '#2c6b50',
  chipActive: '#e4eff9',
  chipActiveBorder: '#bcd7eb',
  chipActiveText: '#2b5f84',
  chipQueued: '#faeedc',
  chipQueuedBorder: '#e9cda5',
  chipQueuedText: '#825a2a',
} as const;

export const fontFamily = {
  regular: 'RethinkSans_400Regular',
  medium: 'RethinkSans_500Medium',
  semibold: 'RethinkSans_600SemiBold',
} as const;

type TypeToken =
  | 'displayLg'
  | 'headlineLg'
  | 'headlineMd'
  | 'headlineSm'
  | 'bodyLg'
  | 'bodyMd'
  | 'bodySm'
  | 'labelXl'
  | 'labelLg'
  | 'labelMd'
  | 'labelSm'
  | 'dataSm';

/* Los letterSpacing de DESIGN.md vienen en em: aquí se pasan a puntos. */
export const typography: Record<TypeToken, TextStyle> = {
  displayLg: { fontFamily: fontFamily.medium, fontSize: 36, lineHeight: 38, letterSpacing: -0.9 },
  headlineLg: { fontFamily: fontFamily.medium, fontSize: 28, lineHeight: 36, letterSpacing: -0.56 },
  headlineMd: { fontFamily: fontFamily.medium, fontSize: 22, lineHeight: 30, letterSpacing: -0.33 },
  headlineSm: {
    fontFamily: fontFamily.semibold,
    fontSize: 18,
    lineHeight: 26,
    letterSpacing: -0.18,
  },
  bodyLg: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 26, letterSpacing: -0.08 },
  bodyMd: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 22, letterSpacing: 0 },
  bodySm: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  labelXl: { fontFamily: fontFamily.medium, fontSize: 18, lineHeight: 24, letterSpacing: -0.18 },
  labelLg: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  labelMd: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  labelSm: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 14, letterSpacing: 0.33 },
  dataSm: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 16, letterSpacing: 0.12 },
};

export const radius = {
  sm: 6,
  default: 12,
  md: 16,
  lg: 20,
  xl: 28,
  full: 9999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 24,
  xl: 40,
  gutter: 24,
  /* Margen lateral en móvil: DESIGN.md pide 32px en escritorio; en
   * pantallas angostas se usa el gutter de 20px para no ahogar el contenido. */
  screen: 20,
} as const;

/* Niveles de elevación de DESIGN.md traducidos a sombras nativas. */
export const elevation: Record<'level2' | 'level3', ViewStyle> = {
  level2: {
    shadowColor: '#2d3439',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  level3: {
    shadowColor: '#2d3439',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 32,
    elevation: 6,
  },
};

/* Altura mínima de cualquier control táctil (44pt, guía de Apple). */
export const MIN_TOUCH_TARGET = 44;
