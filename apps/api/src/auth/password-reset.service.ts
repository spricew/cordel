import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Queue } from 'bullmq';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { EmailJob } from '../queue/email-job.js';
import { EMAIL_QUEUE } from '../queue/queue.tokens.js';
import { RateLimitService } from '../queue/rate-limit.service.js';

/* Recuperación de contraseña.
 *
 * - Pedir el enlace responde igual exista o no el correo: no se puede usar
 *   el formulario para descubrir cuentas. El token viaja en claro solo en el
 *   email; en la base queda su hash SHA-256.
 * - El token vence en una hora, es de un solo uso y al pedir otro se
 *   invalidan los pendientes.
 * - Al guardar la contraseña nueva se revocan TODAS las sesiones del
 *   usuario: si alguien más tenía la cuenta abierta, deja de tenerla. */
const RESET_TTL_MS = 60 * 60 * 1000;
const INVALID_TOKEN_MESSAGE = 'El enlace no es válido o venció. Pide uno nuevo.';

function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  public constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly rateLimit: RateLimitService,
    @Inject(EMAIL_QUEUE) private readonly emails: Queue,
  ) {}

  public async request(email: string): Promise<void> {
    // Frena el spam de correos por email pedido. No revela si la cuenta
    // existe: el contador se lleva igual para correos desconocidos.
    await this.rateLimit.allowPasswordResetRequest(email);
    await this.rateLimit.registerPasswordResetRequest(email);

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user === null) {
      return;
    }

    const now = new Date();
    // Un enlace pendiente deja de servir cuando se pide otro.
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });

    const token = randomBytes(32).toString('base64url');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashResetToken(token),
        expiresAt: new Date(now.getTime() + RESET_TTL_MS),
      },
    });

    const appUrl = this.config.get<string>('APP_URL', 'http://localhost:3000');
    const resetUrl = `${appUrl.replace(/\/+$/, '')}/reset-password/${encodeURIComponent(token)}`;
    const job: EmailJob = {
      kind: 'password-reset',
      to: user.email,
      userName: user.name,
      token,
      resetUrl,
    };

    // Si la cola falla, la respuesta sigue siendo 200: la promesa es no
    // revelar si el correo existe. El fallo queda en el log para revisarlo.
    try {
      await this.emails.add('password-reset', job, {
        removeOnComplete: { count: 20 },
        removeOnFail: { count: 20 },
      });
    } catch (error: unknown) {
      this.logger.error(
        `No se pudo encolar el correo de recuperación para ${user.email}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  public async reset(token: string, password: string): Promise<void> {
    const row = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
    });
    if (row === null || row.usedAt !== null || row.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(INVALID_TOKEN_MESSAGE);
    }

    // El hash se calcula fuera de la transacción: bcrypt es lento y no
    // necesita bloqueo de base de datos.
    const passwordHash = await bcrypt.hash(password, 10);

    const changed = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      // Reclamar el token dentro de la transacción evita que dos
      // peticiones simultáneas usen el mismo enlace.
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: row.userId },
        data: { passwordHash },
      });
      await tx.session.deleteMany({ where: { userId: row.userId } });
      return true;
    });

    if (!changed) {
      throw new BadRequestException(INVALID_TOKEN_MESSAGE);
    }
  }
}
