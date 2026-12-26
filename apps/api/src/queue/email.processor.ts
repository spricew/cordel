import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { Redis } from 'ioredis';
import { MailerService } from '../mail/mailer.service.js';
import { REDIS_CONNECTION } from './queue.tokens.js';
import type { EmailJob } from './email-job.js';

/* Worker de la cola `emails`: procesa cada trabajo una vez (BullMQ
 * garantiza at-least-once; con removeOnComplete no se repiten).
 * Arranca con el módulo y muere con el módulo (onModuleDestroy cierra
 * la conexión bloqueante del worker — obligatorio para terminar limpio). */
@Injectable()
export class EmailProcessor implements OnModuleInit, OnModuleDestroy {
  private worker: Worker | null = null;

  public constructor(
    @Inject(REDIS_CONNECTION) private readonly redis: Redis,
    private readonly mailer: MailerService,
  ) {}

  public onModuleInit(): void {
    this.worker = new Worker<EmailJob>(
      'emails',
      async (job: Job<EmailJob>): Promise<void> => {
        switch (job.data.kind) {
          case 'invitation':
            await this.mailer.send(
              job.data.to,
              `Te invitaron a ${job.data.organizationName} en Cordel`,
              `${job.data.inviterName} te invitó a la organización ` +
                `"${job.data.organizationName}" de Cordel.\n\n` +
                'Acepta la invitación con ESTE email desde este enlace:\n' +
                `${job.data.acceptUrl}\n\n` +
                'Si el enlace no funciona, pega este código en la aplicación:\n\n' +
                `${job.data.token}\n\n` +
                '(El código vence en 7 días.)',
            );
            return;
          case 'password-reset':
            await this.mailer.send(
              job.data.to,
              'Restablece tu contraseña de Cordel',
              `Hola ${job.data.userName}:\n\n` +
                'Recibimos una solicitud para restablecer la contraseña de tu cuenta.\n\n' +
                'Abre este enlace para elegir una contraseña nueva:\n' +
                `${job.data.resetUrl}\n\n` +
                'El enlace vence en 1 hora y solo se puede usar una vez.\n' +
                'Si no solicitaste este cambio, ignora este correo.',
            );
            return;
          case 'email-verification':
            await this.mailer.send(
              job.data.to,
              'Confirma tu correo en Cordel',
              `Hola ${job.data.userName}:\n\n` +
                'Gracias por crear tu cuenta en Cordel.\n\n' +
                'Abre este enlace para confirmar tu correo electrónico:\n' +
                `${job.data.verifyUrl}\n\n` +
                'El enlace vence en 24 horas y solo se puede usar una vez.\n' +
                'Si no creaste esta cuenta, ignora este correo.',
            );
            return;
          default:
            throw new Error('Trabajo de email desconocido');
        }
      },
      { connection: this.redis },
    );
  }

  public async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }
}
