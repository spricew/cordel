import { expect, test } from '@playwright/test';

test.describe('smoke público', () => {
  test('la landing pública carga y enlaza al registro y al login', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Cordel — Trabajo sereno, estructura clara');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Trabajo sereno. Estructura clara.' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Crear cuenta' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Iniciar sesión' }).first()).toBeVisible();
  });

  test('el login muestra el formulario accesible', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByLabel('Correo electrónico')).toBeVisible();
    await expect(page.getByLabel('Contraseña', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Crear cuenta' })).toBeVisible();
  });

  test('una ruta protegida sin sesión redirige al login conservando el destino', async ({
    page,
  }) => {
    await page.goto('/organizations');

    await page.waitForURL(
      (url) => url.pathname === '/login' && url.searchParams.get('next') === '/organizations',
    );
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
    await expect(page.locator('input[type="hidden"][name="next"]')).toHaveValue('/organizations');
  });

  test('el login con credenciales inválidas muestra el error de la API', async ({ page }) => {
    await page.goto('/login');

    const email = `smoke-${Date.now()}@cordel.test`;
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill('Clave-Incorrecta-123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    await expect(page.getByText('Correo o contraseña incorrectos')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('el enlace de recuperación lleva al formulario de contraseña', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();

    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(page.getByRole('heading', { name: '¿Olvidaste tu contraseña?' })).toBeVisible();
    await expect(page.getByLabel('Correo electrónico')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar enlace' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();
  });
});
