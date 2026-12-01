import type { UserSummary } from '@cordel/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import * as authApi from '@/api/auth';
import type { LoginInput, RegisterInput, StoredSession } from '@/api/auth';
import { configureApiClient, type ApiError } from '@/api/client';
import { clearOfflineCache, setOfflineCacheScope } from '@/storage/offline-cache';

import { clearSession, loadSession, saveSession } from './session-storage';

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in';

export type AuthActionResult = { ok: true } | { ok: false; error: ApiError };

interface AuthContextValue {
  status: AuthStatus;
  user: UserSummary | null;
  /** true cuando la sesión se cerró porque la API respondió 401. */
  sessionExpired: boolean;
  signIn: (input: LoginInput) => Promise<AuthActionResult>;
  signUp: (input: RegisterInput) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [sessionExpired, setSessionExpired] = useState(false);

  // El cliente HTTP lee el token de forma síncrona; la ref evita
  // reconfigurarlo en cada render.
  const tokenRef = useRef<string | null>(null);

  const dropSession = useCallback(async (expired: boolean) => {
    tokenRef.current = null;
    setSession(null);
    setSessionExpired(expired);
    setStatus('signed-out');
    // La caché offline tiene datos de la cuenta: se borra junto con el token.
    setOfflineCacheScope(null);
    await Promise.all([clearSession(), clearOfflineCache()]);
  }, []);

  useEffect(() => {
    configureApiClient({
      getToken: () => tokenRef.current,
      onUnauthorized: () => {
        if (tokenRef.current !== null) void dropSession(true);
      },
    });
  }, [dropSession]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const stored = await loadSession();
      if (cancelled) return;

      if (stored === null) {
        setStatus('signed-out');
        return;
      }

      tokenRef.current = stored.token;
      setOfflineCacheScope(stored.user.id);
      setSession(stored);
      setStatus('signed-in');

      // Revalida contra la API. Si la sesión fue revocada, el cliente
      // recibe 401 y onUnauthorized la descarta. Sin red se conserva.
      const result = await authApi.me();
      if (!cancelled && result.ok) {
        const refreshed = { ...stored, user: result.data };
        setSession(refreshed);
        await saveSession(refreshed);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (input: LoginInput): Promise<AuthActionResult> => {
    const result = await authApi.login(input);
    if (!result.ok) return { ok: false, error: result.error };

    const { token, expiresAt, id, email, name } = result.data;
    const next: StoredSession = { token, expiresAt, user: { id, email, name } };

    tokenRef.current = token;
    setOfflineCacheScope(id);
    await saveSession(next);
    setSession(next);
    setSessionExpired(false);
    setStatus('signed-in');
    return { ok: true };
  }, []);

  const signUp = useCallback(
    async (input: RegisterInput): Promise<AuthActionResult> => {
      const registered = await authApi.register(input);
      if (!registered.ok) return { ok: false, error: registered.error };
      return signIn({ email: input.email, password: input.password });
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    // Se invalida el token en la API, pero aunque falle (sin red) la
    // sesión local se borra igual.
    if (tokenRef.current !== null) await authApi.logout();
    await dropSession(false);
  }, [dropSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      sessionExpired,
      signIn,
      signUp,
      signOut,
    }),
    [status, session, sessionExpired, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  }
  return context;
}
