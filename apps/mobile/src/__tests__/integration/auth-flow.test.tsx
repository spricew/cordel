import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import LoginScreen from '@/app/(auth)/login';
import { request } from '@/api/client';
import { isTaskList } from '@/api/guards';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { createMemoryStore } from '@/storage/memory-store';
import { configureOfflineCache, readCache, writeCache } from '@/storage/offline-cache';
import { mockFetch } from '@/test-utils/fetch-mock';
import { task, user } from '@/test-utils/fixtures';

/*
 * Integración: pantalla de login + AuthProvider + cliente HTTP +
 * SecureStore + caché offline. Solo la red (fetch) y el llavero nativo
 * están simulados.
 */
jest.mock('expo-router', () => {
  const { Text: RNText } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Link: ({ children }: { children: ReactNode }) => <RNText>{children}</RNText>,
  };
});

const secureStore = SecureStore as typeof SecureStore & { __reset: () => void };

function Status() {
  const { status, user: current } = useAuth();
  return <Text testID="status">{`${status}:${current?.name ?? ''}`}</Text>;
}

function renderApp() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <AuthProvider>
        <Status />
        <LoginScreen />
      </AuthProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  secureStore.__reset();
  configureOfflineCache(createMemoryStore());
});

describe('flujo de autenticación', () => {
  it('valida el formulario sin llamar a la API', async () => {
    const { fetchMock } = mockFetch({});
    await renderApp();
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signed-out:'));

    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('Escribe un correo válido.')).toBeOnTheScreen();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('muestra un error claro con credenciales inválidas', async () => {
    mockFetch({ 'POST /auth/login': { status: 401, body: { message: 'Credenciales inválidas' } } });
    await renderApp();

    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@cordel.app');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'incorrecta');
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeOnTheScreen();
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('inicia sesión, guarda el token en SecureStore y lo usa; un 401 cierra la sesión y borra la caché', async () => {
    const { requests } = mockFetch({
      'POST /auth/login': {
        status: 200,
        body: { ...user, token: 'token-abc', expiresAt: '2099-01-01T00:00:00.000Z' },
      },
      'GET /organizations': { status: 401 },
    });
    await renderApp();

    await fireEvent.changeText(screen.getByLabelText('Correo'), '  ANA@cordel.app ');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta123');
    await fireEvent.press(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() =>
      expect(screen.getByTestId('status')).toHaveTextContent('signed-in:Ana López'),
    );
    expect(requests[0]?.body).toEqual({ email: 'ana@cordel.app', password: 'secreta123' });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'cordel.session',
      expect.stringContaining('token-abc'),
      expect.anything(),
    );

    await writeCache('tasks', [task]);
    await expect(readCache('tasks', isTaskList)).resolves.not.toBeNull();

    await request('/organizations');
    expect(requests[1]?.headers.Authorization).toBe('Bearer token-abc');

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('signed-out:'));
    expect(screen.getByText('Tu sesión venció. Vuelve a iniciar sesión.')).toBeOnTheScreen();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    await expect(readCache('tasks', isTaskList)).resolves.toBeNull();
  });
});
