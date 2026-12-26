import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { EmailJob } from '../queue/email-job.js';
import { EMAIL_QUEUE } from '../queue/queue.tokens.js';
import { RateLimitService } from '../queue/rate-limit.service.js';

/* Verificación de correo.
 *
 * - Al registrar se envía un enlace; el token viaja en claro solo en el
 *   correo y en la base queda su hash SHA-256.
 * - El token vence en 24 horas, es de un solo uso y al pedir otro se
 *   invalidan los pendientes.
 * - La verificación es un aviso: no bloquea crear organizaciones ni
 *   aceptar invitaciones. */
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const INVALID_TOKEN_MESSAGE = 'El enlace de verificación no es válido o venció. Pide uno nuevo.';

export interface EmailVerificationUser {
  id: string;
  email: string;
  name: string;
}

function hashVerificationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  public constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly rateLimit: RateLimitService,
    @Inject(EMAIL_QUEUE) private readonly emails: Queue,
  ) {}

  // Se llama al terminar el registro. Un fallo al emitir o encolar el
  // correo no debe tumbar la creación de la cuenta.
  public async sendOnRegister(user: EmailVerificationUser): Promise<void> {
    try {
      await this.issue(user);
    } catch (error: unknown) {
      this.logger.error(
        `No se pudo enviar la verificación de correo para ${user.email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  public async resend(userId: string): Promise<void> {
    await this.rateLimit.allowEmailVerificationRequest(userId);
    await this.rateLimit.registerEmailVerificationRequest(userId);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, emailVerifiedAt: true },
    });
    if (user === null) {
      throw new NotFoundException('Usuario no encontrado');
    }
    if (user.emailVerifiedAt !== null) {
      return;
    }

    await this.issue({ id: user.id, email: user.email, name: user.name });
  }

  private async issue(user: EmailVerificationUser): Promise<void> {
    const now = new Date();
    await this.prisma.emailVerificationToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });

    const token = randomBytes(32).toString('base64url');
    await this.prisma.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashVerificationToken(token),
        expiresAt: new Date(now.getTime() + VERIFICATION_TTL_MS),
      },
    });

    const appUrl = this.config.get<string>('APP_URL', 'http://localhost:3000');
    const verifyUrl = `${appUrl.replace(/\/+$/, '')}/verify-email/${encodeURIComponent(token)}`;
    const job: EmailJob = {
      kind: 'email-verification',
      to: user.email,
      userName: user.name,
      token,
      verifyUrl,
    };

    try {
      await this.emails.add('email-verification', job, {
        removeOnComplete: { count: 20 },
        removeOnFail: { count: 20 },
      });
    } catch (error: unknown) {
      this.logger.error(
        `No se pudo encolar el correo de verificación para ${user.email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  public async verify(token: string): Promise<void> {
    const row = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash: hashVerificationToken(token) },
    });
    if (row === null || row.usedAt !== null || row.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(INVALID_TOKEN_MESSAGE);
    }

    const changed = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      // Reclamar el token dentro de la transacción evita que dos
      // peticiones simultáneas verifiquen con el mismo enlace.
      const claimed = await tx.emailVerificationToken.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: row.userId },
        data: { emailVerifiedAt: now },
      });
      await tx.emailVerificationToken.updateMany({
        where: { userId: row.userId, usedAt: null },
        data: { usedAt: now },
      });
      return true;
    });

    if (!changed) {
      throw new BadRequestException(INVALID_TOKEN_MESSAGE);
    }
  }
}
