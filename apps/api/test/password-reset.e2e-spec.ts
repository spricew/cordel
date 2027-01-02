import type { INestApplication } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { createHash } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { REDIS_CONNECTION } from '../src/queue/queue.tokens.js';
import {
  cleanupEmailFiles,
  cleanupTenantData,
  createTestApp,
  E2E_PASSWORD,
  registerAndLogin,
} from './e2e-helpers.js';

/* supertest (superagent) tipa body como any: se consume con aserciones
 * concretas y nunca se propaga. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

const INVALID_TOKEN_MESSAGE = 'El enlace no es válido o venció. Pide uno nuevo.';
const GENERIC_MESSAGE = 'Si el correo está registrado, enviamos un enlace de recuperación.';
const NEW_PASSWORD = 'Nueva-Clave-2026!';

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

describe('Recuperación de contraseña (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  let server: Server;

  const ts = Date.now().toString(36);
  const prefix = `rst-${ts}`;
  const userEmail = `${prefix}-user@cordel.test`;
  const ghostEmail = `${prefix}-ghost@cordel.test`;
  const limitEmail = `${prefix}-limit@cordel.test`;

  let userId: string;
  let oldSessionToken: string;

  async function insertResetToken(
    token: string,
    expiresAt = new Date(Date.now() + 60 * 60 * 1000),
  ): Promise<void> {
    await prisma.passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt,
      },
    });
  }

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    server = ctx.server;
    prisma = ctx.prisma;
    redis = app.get<Redis>(REDIS_CONNECTION);

    const user = await registerAndLogin(server, userEmail, 'Reset User', E2E_PASSWORD);
    userId = user.id;
    oldSessionToken = user.token;
  });

  afterAll(async () => {
    await redis.del(
      `rl:password-reset:${userEmail}`,
      `rl:password-reset:${ghostEmail}`,
      `rl:password-reset:${limitEmail}`,
      `rl:login:${userEmail}`,
      `rl:login:${ghostEmail}`,
      `rl:login:${limitEmail}`,
    );
    await cleanupTenantData(prisma, prefix);
    await app.close();
    await cleanupEmailFiles(prefix);
  });

  it('responde igual exista o no el correo, sin filtrar cuentas', async () => {
    const existing = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: userEmail });
    const unknown = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: ghostEmail });
    expect(existing.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(existing.body).toEqual({ message: GENERIC_MESSAGE });
    expect(unknown.body).toEqual(existing.body);

    const tokens = await prisma.passwordResetToken.findMany({ where: { userId } });
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.usedAt).toBeNull();
    expect(tokens[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(tokens[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);

    const unknownTokens = await prisma.passwordResetToken.count({
      where: { user: { email: ghostEmail } },
    });
    expect(unknownTokens).toBe(0);

    const badEmail = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'no-es-correo' });
    const extra = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: userEmail, userId: 'otro' });
    expect(badEmail.status).toBe(400);
    expect(extra.status).toBe(400);
  });

  it('invalidar el token anterior al pedir otro y rechazar el enlace viejo', async () => {
    const oldToken = `${prefix}-token-viejo`;
    await insertResetToken(oldToken);

    const resend = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: userEmail });
    expect(resend.status).toBe(200);

    const oldRow = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(oldToken) },
    });
    expect(oldRow.usedAt).not.toBeNull();

    const pending = await prisma.passwordResetToken.count({
      where: { userId, usedAt: null },
    });
    expect(pending).toBe(1);

    const reset = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: oldToken, password: NEW_PASSWORD });
    expect(reset.status).toBe(400);
    expect(reset.body.message).toBe(INVALID_TOKEN_MESSAGE);
  });

  it('valida el DTO y rechaza tokens inexistentes con el mismo 400', async () => {
    const validToken = `${prefix}-token-valido`;
    await insertResetToken(validToken);

    const shortPassword = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: validToken, password: 'corta' });
    const emptyToken = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: '   ', password: NEW_PASSWORD });
    const extra = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: validToken, password: NEW_PASSWORD, email: userEmail });
    const tooLong = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'a'.repeat(257), password: NEW_PASSWORD });
    const unknown = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: 'token-que-no-existe', password: NEW_PASSWORD });

    expect(shortPassword.status).toBe(400);
    expect(emptyToken.status).toBe(400);
    expect(extra.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(unknown.status).toBe(400);
    expect(unknown.body.message).toBe(INVALID_TOKEN_MESSAGE);

    // El token válido sigue pendiente tras los intentos fallidos.
    const stillPending = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(validToken) },
    });
    expect(stillPending.usedAt).toBeNull();
  });

  it('cambia la contraseña, revoca todas las sesiones y es de un solo uso', async () => {
    const token = `${prefix}-token-reset`;
    await insertResetToken(token);

    const reset = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: NEW_PASSWORD });
    expect(reset.status).toBe(204);

    // La sesión anterior queda revocada.
    const oldSession = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${oldSessionToken}`);
    expect(oldSession.status).toBe(401);
    expect(await prisma.session.count({ where: { userId } })).toBe(0);

    // La contraseña vieja ya no sirve.
    const oldLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: E2E_PASSWORD });
    expect(oldLogin.status).toBe(401);

    // La nueva sí, y la sesión nueva funciona.
    const newLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: NEW_PASSWORD });
    expect(newLogin.status).toBe(200);
    expect(typeof newLogin.body.token).toBe('string');
    const me = await request(server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newLogin.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ id: userId, email: userEmail });

    // Reutilizar el token devuelve el 400 genérico.
    const reuse = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token, password: 'Otra-Clave-2026!' });
    expect(reuse.status).toBe(400);
    expect(reuse.body.message).toBe(INVALID_TOKEN_MESSAGE);
    const row = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(token) },
    });
    expect(row.usedAt).not.toBeNull();

    // El login nuevo sigue funcionando (el intento de reuso no cambió la clave).
    const loginAfterReuse = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: NEW_PASSWORD });
    expect(loginAfterReuse.status).toBe(200);
  });

  it('rechaza un token vencido sin consumirlo', async () => {
    const expiredToken = `${prefix}-token-vencido`;
    await insertResetToken(expiredToken, new Date(Date.now() - 60_000));

    const res = await request(server)
      .post('/api/v1/auth/reset-password')
      .send({ token: expiredToken, password: 'Otra-Clave-2026!' });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(INVALID_TOKEN_MESSAGE);

    const row = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: hashToken(expiredToken) },
    });
    expect(row.usedAt).toBeNull();

    const stillWorks = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: NEW_PASSWORD });
    expect(stillWorks.status).toBe(200);
  });

  it('limita a 5 solicitudes de recuperación por correo en la ventana', async () => {
    for (let index = 1; index <= 5; index += 1) {
      const res = await request(server)
        .post('/api/v1/auth/forgot-password')
        .send({ email: limitEmail });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ message: GENERIC_MESSAGE });
    }
    const blocked = await request(server)
      .post('/api/v1/auth/forgot-password')
      .send({ email: limitEmail });
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe(
      'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    );
  });
});
