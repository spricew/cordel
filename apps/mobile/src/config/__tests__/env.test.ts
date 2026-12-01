import type { AppConfig } from '../env';

const ORIGINAL_ENV = { ...process.env };

function loadWith(values: Record<string, string | undefined>): AppConfig {
  process.env = { ...ORIGINAL_ENV, ...values };
  let loaded: AppConfig | undefined;
  jest.isolateModules(() => {
    loaded = (require('../env') as typeof import('../env')).config;
  });
  if (loaded === undefined) throw new Error('config no cargó');
  return loaded;
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe('config/env', () => {
  it('une la URL y el prefijo sin barras duplicadas', () => {
    const config = loadWith({
      EXPO_PUBLIC_API_URL: 'https://api.cordel.app/',
      EXPO_PUBLIC_API_PREFIX: 'api/v1/',
    });
    expect(config.apiBaseUrl).toBe('https://api.cordel.app/api/v1');
  });

  it('usa el timeout por defecto si el valor no es numérico', () => {
    const config = loadWith({ EXPO_PUBLIC_API_TIMEOUT_MS: 'abc' });
    expect(config.requestTimeoutMs).toBe(10_000);
  });

  it('falla si falta la URL de la API', () => {
    expect(() => loadWith({ EXPO_PUBLIC_API_URL: '' })).toThrow('EXPO_PUBLIC_API_URL');
  });

  it('exige https en producción', () => {
    expect(() =>
      loadWith({ EXPO_PUBLIC_APP_ENV: 'production', EXPO_PUBLIC_API_URL: 'http://api.cordel.app' }),
    ).toThrow('https');
  });

  it('acepta https en producción', () => {
    const config = loadWith({
      EXPO_PUBLIC_APP_ENV: 'production',
      EXPO_PUBLIC_API_URL: 'https://cordel-production.up.railway.app',
    });
    expect(config.appEnv).toBe('production');
  });
});
