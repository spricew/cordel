import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { EmailJob } from '../queue/email-job.js';
import type { RateLimitService } from '../queue/rate-limit.service.js';
import { EmailVerificationService } from './email-verification.service.js';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/require-await */
/* eslint-disable @typescript-eslint/unbound-method */

const TOKEN = 'verify-token-value';
const TOKEN_HASH = createHash('sha256').update(TOKEN).digest('hex');

interface VerificationTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface MockUser {
  id: string;
  email: string;
  name: string;
  emailVerifiedAt: Date | null;
}

interface MockState {
  user: MockUser | null;
  token: VerificationTokenRow | null;
  claimedCount: number;
  createdTokenHash: string | null;
  mergedTokenExpiresAt: Date | null;
  queuedJob: EmailJob | null;
  updatedEmailVerifiedAt: Date | null;
  markedOtherTokens: boolean;
}

function createHarness(overrides: Partial<MockState> = {}) {
  const now = new Date();
  const state: MockState = {
    user: {
      id: 'user_1',
      email: 'owner@cordel.test',
      name: 'Owner',
      emailVerifiedAt: null,
    },
    token: {
      id: 'verify_1',
      userId: 'user_1',
      tokenHash: TOKEN_HASH,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      usedAt: null,
      createdAt: now,
    },
    claimedCount: 1,
    createdTokenHash: null,
    mergedTokenExpiresAt: null,
    queuedJob: null,
    updatedEmailVerifiedAt: null,
    markedOtherTokens: false,
    ...overrides,
  };

  let txTokenUpdateCalls = 0;
  const tx = {
    emailVerificationToken: {
      updateMany: vi.fn().mockImplementation(async () => {
        txTokenUpdateCalls += 1;
        if (txTokenUpdateCalls === 1) {
          return { count: state.claimedCount };
        }
        state.markedOtherTokens = true;
        return { count: 1 };
      }),
    },
    user: {
      update: vi.fn().mockImplementation(async ({ data }: { data: { emailVerifiedAt: Date } }) => {
        state.updatedEmailVerifiedAt = data.emailVerifiedAt;
        return { id: state.token?.userId ?? 'user_1' };
      }),
    },
  };

  const prisma = {
    user: {
      findUnique: vi.fn().mockImplementation(async () => state.user),
    },
    emailVerificationToken: {
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      create: vi
        .fn()
        .mockImplementation(
          async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
            state.createdTokenHash = data.tokenHash;
            state.mergedTokenExpiresAt = data.expiresAt;
            return {
              id: 'verify_new',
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
    allowEmailVerificationRequest: vi.fn().mockResolvedValue(undefined),
    registerEmailVerificationRequest: vi.fn().mockResolvedValue(undefined),
  } as unknown as RateLimitService;

  const queue = {
    add: vi.fn().mockImplementation(async (_name: string, job: EmailJob) => {
      state.queuedJob = job;
      return { id: 'job_1' };
    }),
  } as unknown as Queue;

  const service = new EmailVerificationService(prisma, config, rateLimit, queue);

  return { service, state, tx, prisma, rateLimit, queue };
}

describe('EmailVerificationService.sendOnRegister', () => {
  it('crea un token hasheado, invalida los anteriores y encola el correo', async () => {
    const { service, state, prisma, queue } = createHarness();

    const before = Date.now();
    await service.sendOnRegister({
      id: 'user_1',
      email: 'owner@cordel.test',
      name: 'Owner',
    });
    const after = Date.now();

    expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(prisma.emailVerificationToken.create).toHaveBeenCalledTimes(1);

    const job = state.queuedJob;
    expect(job).not.toBeNull();
    if (job === null || job.kind !== 'email-verification') {
      throw new Error('El correo encolado no es de verificación');
    }

    expect(job.to).toBe('owner@cordel.test');
    expect(job.verifyUrl).toBe(`http://localhost:3000/verify-email/${job.token}`);
    expect(state.createdTokenHash).toBe(createHash('sha256').update(job.token).digest('hex'));
    expect(state.createdTokenHash).not.toBe(job.token);
    expect(queue.add).toHaveBeenCalledWith(
      'email-verification',
      expect.objectContaining({ kind: 'email-verification' }),
      expect.any(Object),
    );

    const expiresAt = state.mergedTokenExpiresAt;
    expect(expiresAt).not.toBeNull();
    if (expiresAt !== null) {
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + 23 * 60 * 60 * 1000);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(after + 25 * 60 * 60 * 1000);
    }
  });

  it('no lanza si la cola de correos falla', async () => {
    const { service, prisma, queue } = createHarness();
    vi.mocked(queue.add).mockRejectedValueOnce(new Error('Redis caído'));

    await expect(
      service.sendOnRegister({ id: 'user_1', email: 'owner@cordel.test', name: 'Owner' }),
    ).resolves.toBeUndefined();
    expect(prisma.emailVerificationToken.create).toHaveBeenCalledTimes(1);
  });
});

describe('EmailVerificationService.verify', () => {
  it('marca el correo como verificado e invalida los tokens pendientes', async () => {
    const { service, state, tx } = createHarness();

    await service.verify(TOKEN);

    expect(state.updatedEmailVerifiedAt).not.toBeNull();
    expect(state.markedOtherTokens).toBe(true);
    expect(tx.emailVerificationToken.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 'verify_1', usedAt: null, expiresAt: { gt: expect.any(Date) } },
      data: { usedAt: expect.any(Date) },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user_1' },
      data: { emailVerifiedAt: expect.any(Date) },
    });
    expect(tx.emailVerificationToken.updateMany).toHaveBeenNthCalledWith(2, {
      where: { userId: 'user_1', usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
  });

  it('rechaza un token vencido sin verificar la cuenta', async () => {
    const { service, tx } = createHarness({
      token: {
        id: 'verify_1',
        userId: 'user_1',
        tokenHash: TOKEN_HASH,
        expiresAt: new Date(Date.now() - 1_000),
        usedAt: null,
        createdAt: new Date(),
      },
    });

    await expect(service.verify(TOKEN)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('rechaza un token ya usado', async () => {
    const { service, tx } = createHarness({
      token: {
        id: 'verify_1',
        userId: 'user_1',
        tokenHash: TOKEN_HASH,
        expiresAt: new Date(Date.now() + 3_600_000),
        usedAt: new Date(),
        createdAt: new Date(),
      },
    });

    await expect(service.verify(TOKEN)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('rechaza el token cuando otra petición lo reclamó primero', async () => {
    const { service, tx } = createHarness({ claimedCount: 0 });

    await expect(service.verify(TOKEN)).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });
});

describe('EmailVerificationService.resend', () => {
  it('aplica rate limit y no envía nada si el correo ya está verificado', async () => {
    const { service, rateLimit, prisma, queue } = createHarness({
      user: {
        id: 'user_1',
        email: 'owner@cordel.test',
        name: 'Owner',
        emailVerifiedAt: new Date(),
      },
    });

    await service.resend('user_1');

    expect(rateLimit.allowEmailVerificationRequest).toHaveBeenCalledWith('user_1');
    expect(rateLimit.registerEmailVerificationRequest).toHaveBeenCalledWith('user_1');
    expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('emite un enlace nuevo cuando el correo sigue sin verificar', async () => {
    const { service, state, prisma, queue } = createHarness();

    await service.resend('user_1');

    expect(state.createdTokenHash).not.toBeNull();
    expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledTimes(1);
    expect(queue.add).toHaveBeenCalledTimes(1);
  });

  it('responde 404 si el usuario ya no existe', async () => {
    const { service, prisma, queue } = createHarness({ user: null });

    await expect(service.resend('user_missing')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });
});
