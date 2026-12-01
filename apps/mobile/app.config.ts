import type { ConfigContext, ExpoConfig } from 'expo/config';

type AppEnv = 'development' | 'production';

// Expo carga .env, .env.development o .env.production antes de evaluar
// este archivo, así que el entorno ya está disponible aquí.
const APP_ENV: AppEnv = process.env.EXPO_PUBLIC_APP_ENV === 'production' ? 'production' : 'development';
const IS_PRODUCTION = APP_ENV === 'production';

// Proyecto de EAS vinculado con `eas init` (@spricew/cordel). Con
// configuración dinámica la CLI no puede escribirlo sola.
const EAS_PROJECT_ID = '6162e65a-24b2-4983-8f5c-b552e8370bfe';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: IS_PRODUCTION ? 'Cordel' : 'Cordel (dev)',
  slug: 'cordel',
  owner: 'spricew',
  scheme: 'cordel',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  backgroundColor: '#f8f7f4',
  ios: {
    supportsTablet: false,
    bundleIdentifier: IS_PRODUCTION ? 'app.cordel.mobile' : 'app.cordel.mobile.dev',
  },
  android: {
    package: IS_PRODUCTION ? 'app.cordel.mobile' : 'app.cordel.mobile.dev',
    adaptiveIcon: {
      backgroundColor: '#f8f7f4',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
        backgroundColor: '#f8f7f4',
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    appEnv: APP_ENV,
    eas: {
      projectId: EAS_PROJECT_ID,
    },
  },
});
