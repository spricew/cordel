import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { json, urlencoded } from 'express';
import { readdir, unlink } from 'node:fs/promises';
import type { Server } from 'node:http';
import * as path from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/* Bootstrap equivalente a main.ts (parsers con límite de 8 MB, prefijo,
 * ValidationPipe y filtro global) compartido por los e2e nuevos. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

export const E2E_PASSWORD = 'Prueba-2026!';

export interface TestApp {
  app: NestExpressApplication;
  server: Server;
  prisma: PrismaService;
}

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  app.use(json({ limit: '8mb' }));
  app.use(urlencoded({ extended: true, limit: '8mb' }));
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.init();

  return {
    app,
    server: app.getHttpServer(),
    prisma: app.get(PrismaService),
  };
}

export async function registerAndLogin(
  server: Server,
  email: string,
  name: string,
  password = E2E_PASSWORD,
): Promise<{ id: string; token: string }> {
  const registered = await request(server)
    .post('/api/v1/auth/register')
    .send({ email, name, password });
  if (registered.status !== 201) {
    throw new Error(`No se pudo registrar ${email}: ${registered.status}`);
  }
  const login = await request(server).post('/api/v1/auth/login').send({ email, password });
  if (login.status !== 200) {
    throw new Error(`No se pudo iniciar sesión con ${email}: ${login.status}`);
  }
  return { id: registered.body.id as string, token: login.body.token as string };
}

/* Limpieza por prefijo en orden inverso de llaves foráneas. Devuelve las
 * claves de adjuntos halladas para que cada suite borre sus archivos. */
export async function cleanupTenantData(prisma: PrismaService, prefix: string): Promise<string[]> {
  const orgSlug = { startsWith: prefix };
  const userEmail = { startsWith: prefix };
  const orgIds = (
    await prisma.organization.findMany({ where: { slug: orgSlug }, select: { id: true } })
  ).map((org) => org.id);

  const attachments = await prisma.attachment.findMany({
    where: {
      OR: [{ organizationId: { in: orgIds } }, { uploadedBy: { email: userEmail } }],
    },
    select: { storageKey: true },
  });

  await prisma.notification.deleteMany({
    where: {
      OR: [
        { user: { email: userEmail } },
        { task: { team: { organization: { slug: orgSlug } } } },
        { subtask: { task: { team: { organization: { slug: orgSlug } } } } },
      ],
    },
  });
  await prisma.comment.deleteMany({
    where: {
      OR: [
        { author: { email: userEmail } },
        { task: { team: { organization: { slug: orgSlug } } } },
        { subtask: { task: { team: { organization: { slug: orgSlug } } } } },
      ],
    },
  });
  await prisma.attachment.deleteMany({
    where: {
      OR: [{ organizationId: { in: orgIds } }, { uploadedBy: { email: userEmail } }],
    },
  });
  await prisma.subtaskDependency.deleteMany({
    where: {
      OR: [
        { subtask: { task: { team: { organization: { slug: orgSlug } } } } },
        { dependsOn: { task: { team: { organization: { slug: orgSlug } } } } },
      ],
    },
  });
  await prisma.subtask.deleteMany({
    where: { task: { team: { organization: { slug: orgSlug } } } },
  });
  await prisma.task.deleteMany({
    where: { team: { organization: { slug: orgSlug } } },
  });
  await prisma.teamMember.deleteMany({
    where: {
      OR: [{ team: { organization: { slug: orgSlug } } }, { user: { email: userEmail } }],
    },
  });
  await prisma.team.deleteMany({ where: { organization: { slug: orgSlug } } });
  await prisma.invitation.deleteMany({
    where: {
      OR: [{ organization: { slug: orgSlug } }, { email: userEmail }],
    },
  });
  await prisma.membership.deleteMany({
    where: {
      OR: [{ organization: { slug: orgSlug } }, { user: { email: userEmail } }],
    },
  });
  await prisma.auditLog.deleteMany({
    where: { organization: { slug: orgSlug } },
  });
  await prisma.organization.deleteMany({ where: { slug: orgSlug } });
  await prisma.session.deleteMany({ where: { user: { email: userEmail } } });
  await prisma.passwordResetToken.deleteMany({
    where: { user: { email: userEmail } },
  });
  await prisma.emailVerificationToken.deleteMany({
    where: { user: { email: userEmail } },
  });
  await prisma.user.deleteMany({ where: { email: userEmail } });

  return attachments.map((attachment) => attachment.storageKey);
}

/* Borra los correos de papel generados por el MailerService de desarrollo
 * (storage/emails) cuyo destinatario contiene el prefijo de la suite. */
export async function cleanupEmailFiles(prefix: string): Promise<void> {
  const dir = path.resolve(process.cwd(), 'storage', 'emails');
  const files = await readdir(dir).catch(() => [] as string[]);
  await Promise.all(
    files
      .filter((file) => file.includes(prefix))
      .map((file) => unlink(path.join(dir, file)).catch(() => undefined)),
  );
}
