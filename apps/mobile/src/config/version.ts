import Constants from 'expo-constants';

/* Versión semver de la app (package.json -> app.config.ts). Se muestra en
 * el login para que un reporte de error diga con qué versión ocurrió. */
export const appVersion: string = Constants.expoConfig?.version ?? '0.0.0';
