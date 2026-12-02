/*
 * config/env.ts valida las variables al importarse; en pruebas se fijan
 * valores de desarrollo antes de cargar cualquier módulo de la app.
 */
process.env.EXPO_PUBLIC_APP_ENV = 'development';
process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
process.env.EXPO_PUBLIC_API_PREFIX = '/api/v1';
process.env.EXPO_PUBLIC_API_TIMEOUT_MS = '1000';
