import { BadRequestException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { EmailJob } from '../queue/email-job.js';
import type { RateLimitService } from '../queue/rate-limit.service.js';
import { PasswordResetService } from './password-reset.service.js';

/* Mocks con la forma del cliente Prisma. Cada caso comprueba el efecto
 * observable (token hasheado, correo encolado, sesiones revocadas), no
 * los detalles internos. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/unbound-method */

const TOKEN = 'reset-token-value';
const TOKEN_HASH = createHash('sha256').update(TOKEN).digest('hex');

interface ResetTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface MockState {
  user: { id: string; email: string; name: string } | null;
  token: ResetTokenRow | null;
  invalidatedCount: number;
  claimedCount: number;
  createdTokenHash: string | null;
  queuedJob: EmailJob | null;
  updatedPasswordHash: string | null;
}

function createHarness(overrides: Partial<MockState> = {}) {
  const now = new Date();
  const state: MockState = {
    user: { id: 'user_1', email: 'owner@cordel.test', name: 'Owner' },
    token: {
      id: 'reset_1',
      userId: 'user_1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 3_600_000),
      usedAt: null,
      createdAt: now,
    },
    invalidatedCount: 0,
    claimedCount: 1,
    createdTokenHash: null,
    queuedJob: null,
    updatedPasswordHash: null,
    ...overrides,
  };

  const tx = {
    passwordResetToken: {
      updateMany: vi.fn().mockImplementation(async () => ({ count: state.claimedCount })),
    },
    user: {
      update: vi.fn().mockImplementation(async ({ data }: { data: { passwordHash: string } }) => {
        state.updatedPasswordHash = data.passwordHash;
        return { id: state.token?.userId ?? 'user_1' };
      }),
    },
    session: {
      deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
  };

  const prisma = {
    user: {
      findUnique: vi.fn().mockImplementation(async () => state.user),
    },
    passwordResetToken: {
      updateMany: vi.fn().mockImplementation(async () => ({ count: state.invalidatedCount })),
      create: vi
        .fn()
        .mockImplementation(
          async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
            state.createdTokenHash = data.tokenHash;
            return {
              id: 'reset_new',
              userId: data.userId,
              tokenHash: data.tokenHash,
              expiresAt: data.expiresAt,
              usedAt: null,
              createdAt: now,
            };
          },
        ),
      findUnique: vi.fn().mockImplementation(async () => state.token),
    },
    $transaction: vi
      .fn()
      .mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as PrismaService;

  const config = {
    get: vi.fn().mockImplementation((key: string, fallback: string) => {
      if (key === 'APP_URL') return 'http://localhost:3000';
      return fallback;
    }),
  } as unknown as ConfigService;

  const rateLimit = {
    allowPasswordResetRequest: vi.fn().mockResolvedValue(undefined),
    registerPasswordResetRequest: vi.fn().mockResolvedValue(undefined),
  } as unknown as RateLimitService;

  const queue = {
    add: vi.fn().mockImplementation(async (_name: string, job: EmailJob) => {
      state.queuedJob = job;
    }),
  } as unknown as Queue;

  const service = new PasswordResetService(prisma, config, rateLimit, queue);

  return { service, state, tx, prisma, rateLimit, queue };
}

describe('PasswordResetService.request', () => {
  it('no crea token ni encola correo cuando el email no está registrado', async () => {
    const { service, state, prisma, rateLimit, queue } = createHarness({ user: null });

    await service.request('nadie@cordel.test');

    expect(rateLimit.allowPasswordResetRequest).toHaveBeenCalledWith('nadie@cordel.test');
    expect(rateLimit.registerPasswordResetRequest).toHaveBeenCalledWith('nadie@cordel.test');
    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
    expect(state.createdTokenHash).toBeNull();
  });

  it('crea un token hasheado, invalida los anteriores y encola el correo', async () => {
    const { service, state, prisma, queue } = createHarness();

    const before = Date.now();
    await service.request('owner@cordel.test');
    const after = Date.now();

    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(prisma.passwordResetToken.create).toHaveBeenCalledTimes(1);

    const job = state.queuedJob;
    expect(job).not.toBeNull();
    if (job === null || job.kind !== 'password-reset') {
      throw new Error('El correo encolado no es de recuperación');
    }

    expect(job.to).toBe('owner@cordel.test');
    expect(job.resetUrl).toBe(`http://localhost:3000/reset-password/${job.token}`);
    expect(state.createdTokenHash).toBe(createHash('sha256').update(job.token).digest('hex'));
    expect(state.createdTokenHash).not.toBe(job.token);
    expect(queue.add).toHaveBeenCalledWith(
      'password-reset',
      expect.objectContaining({ kind: 'password-reset' }),
      expect.any(Object),
    );

    const createCall = vi.mocked(prisma.passwordResetToken.create).mock.calls[0]?.[0];
    const expiresAt = createCall?.data.expiresAt as Date;
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + 59 * 60 * 1000);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + 61 * 60 * 1000);
  });
});

describe('PasswordResetService.reset', () => {
  it('guarda la contraseña nueva y revoca todas las sesiones del usuario', async () => {
    const { service, state, tx } = createHarness();

    await service.reset(TOKEN, 'NuevaClave!23');

    expect(state.updatedPasswordHash).not.toBeNull();
    if (state.updatedPasswordHash === null) {
      throw new Error('No se guardó el hash de la contraseña');
    }
    await expect(bcrypt.compare('NuevaClave!23', state.updatedPasswordHash)).resolves.toBe(true);
    expect(state.updatedPasswordHash).not.toBe('NuevaClave!23');
    expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'user_1' } });
    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'reset_1', usedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { usedAt: expect.any(Date) },
    });
  });

  it('rechaza un token vencido sin tocar la contraseña ni las sesiones', async () => {
    const { service, tx } = createHarness({
      token: {
        id: 'reset_1',
        userId: 'user_1',
        tokenHash: TOKEN_HASH,
        expiresAt: new Date(Date.now() - 1_000),
        usedAt: null,
        createdAt: new Date(),
      },
    });

    await expect(service.reset(TOKEN, 'NuevaClave!23')).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });

  it('rechaza un token ya usado', async () => {
    const { service, tx } = createHarness({
      token: {
        id: 'reset_1',
        userId: 'user_1',
        tokenHash: TOKEN_HASH,
        expiresAt: new Date(Date.now() + 3_600_000),
        usedAt: new Date(),
        createdAt: new Date(),
      },
    });

    await expect(service.reset(TOKEN, 'NuevaClave!23')).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('rechaza el token cuando otra petición lo reclamó primero', async () => {
    const { service, tx } = createHarness({ claimedCount: 0 });

    await expect(service.reset(TOKEN, 'NuevaClave!23')).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });
});
