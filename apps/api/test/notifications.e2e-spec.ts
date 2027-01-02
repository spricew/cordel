import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { cleanupTenantData, createTestApp, registerAndLogin } from './e2e-helpers.js';

/* supertest (superagent) tipa body como any: se consume con aserciones
 * concretas y nunca se propaga. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

/* eslint-disable @typescript-eslint/no-unsafe-argument */

describe('Notificaciones (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const ts = Date.now().toString(36);
  const prefix = `ntf-${ts}`;
  const orgSlug = `${prefix}-org`;
  const teamSlug = `${prefix}-team`;

  let ownerId: string;
  let ownerToken: string;
  let memberId: string;
  let memberToken: string;
  let orgId: string;
  let teamId: string;

  interface NotificationBody {
    id: string;
    organizationId: string;
    teamId: string | null;
    userId: string;
    type: string;
    title: string;
    body: string;
    taskId: string | null;
    subtaskId: string | null;
    readAt: string | null;
    createdAt: string;
  }

  async function createAssignedTask(title: string, assigneeId = memberId): Promise<string> {
    const res = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title, assigneeId });
    expect(res.status).toBe(201);
    return res.body.id as string;
  }

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    server = ctx.server;
    prisma = ctx.prisma;

    const owner = await registerAndLogin(server, `${prefix}-owner@cordel.test`, 'Owner Ntf');
    ownerId = owner.id;
    ownerToken = owner.token;
    const member = await registerAndLogin(server, `${prefix}-member@cordel.test`, 'Member Ntf');
    memberId = member.id;
    memberToken = member.token;

    await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Org Notificaciones', slug: orgSlug });
    const createdTeam = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Equipo Ntf', slug: teamSlug });
    expect(createdTeam.status).toBe(201);

    const org = await prisma.organization.findUniqueOrThrow({ where: { slug: orgSlug } });
    orgId = org.id;
    const team = await prisma.team.findFirstOrThrow({
      where: { organizationId: orgId, slug: teamSlug },
    });
    teamId = team.id;
    await prisma.membership.create({
      data: { userId: memberId, organizationId: orgId, role: 'MEMBER' },
    });
    await prisma.teamMember.create({
      data: { userId: memberId, teamId, role: 'MEMBER' },
    });
  });

  afterAll(async () => {
    await cleanupTenantData(prisma, prefix);
    await app.close();
  });

  it('sin sesión responde 401 en las rutas /me/notifications', async () => {
    const paths: Array<['get' | 'patch', string]> = [
      ['get', '/api/v1/me/notifications'],
      ['get', '/api/v1/me/notifications/unread-count'],
      ['patch', '/api/v1/me/notifications/read-all'],
      ['patch', '/api/v1/me/notifications/cualquiera/read'],
    ];
    for (const [method, path] of paths) {
      const res = await request(server)[method](path);
      expect(res.status).toBe(401);
    }

    const empty = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    const count = await request(server)
      .get('/api/v1/me/notifications/unread-count')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual([]);
    expect(count.status).toBe(200);
    expect(count.body).toEqual({ count: 0 });
  });

  it('asignar una tarea notifica al responsable y solo a él', async () => {
    const taskId = await createAssignedTask('Preparar entrega');

    const ownerList = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body).toEqual([]);

    const list = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(list.status).toBe(200);
    const notifications = list.body as NotificationBody[];
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toMatchObject({
      organizationId: orgId,
      teamId,
      userId: memberId,
      type: 'TASK_ASSIGNED',
      title: 'Te asignaron una tarea',
      body: 'Preparar entrega',
      taskId,
      subtaskId: null,
      readAt: null,
    });
    expect(typeof notifications[0]?.createdAt).toBe('string');

    const count = await request(server)
      .get('/api/v1/me/notifications/unread-count')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(count.status).toBe(200);
    expect(count.body).toEqual({ count: 1 });
  });

  it('marcar leída respeta propiedad, es idempotente y read-all cuenta las pendientes', async () => {
    const list = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    const notification = (list.body as NotificationBody[])[0];
    if (notification === undefined) throw new Error('Falta la notificación de la prueba anterior');

    const foreign = await request(server)
      .patch(`/api/v1/me/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);
    const ghost = await request(server)
      .patch('/api/v1/me/notifications/no-existe/read')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(foreign.status).toBe(404);
    expect(ghost.status).toBe(404);
    expect(foreign.body.message).toBe(ghost.body.message);
    expect(Object.keys(foreign.body).sort()).toEqual(Object.keys(ghost.body).sort());

    const firstRead = await request(server)
      .patch(`/api/v1/me/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(firstRead.status).toBe(200);
    expect(typeof firstRead.body.readAt).toBe('string');

    const secondRead = await request(server)
      .patch(`/api/v1/me/notifications/${notification.id}/read`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(secondRead.status).toBe(200);
    expect(secondRead.body.readAt).toBe(firstRead.body.readAt);

    const countAfterRead = await request(server)
      .get('/api/v1/me/notifications/unread-count')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(countAfterRead.body).toEqual({ count: 0 });

    const unreadOnly = await request(server)
      .get('/api/v1/me/notifications?unread=true')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(unreadOnly.status).toBe(200);
    expect(unreadOnly.body).toEqual([]);

    await new Promise((resolve) => setTimeout(resolve, 20));
    const secondTaskId = await createAssignedTask('Segunda tarea');

    const pending = await request(server)
      .get('/api/v1/me/notifications?unread=true')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(pending.status).toBe(200);
    expect(pending.body).toHaveLength(1);
    expect(pending.body[0].taskId).toBe(secondTaskId);

    const readAll = await request(server)
      .patch('/api/v1/me/notifications/read-all')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(readAll.status).toBe(200);
    expect(readAll.body).toEqual({ updated: 1 });

    const readAllAgain = await request(server)
      .patch('/api/v1/me/notifications/read-all')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(readAllAgain.body).toEqual({ updated: 0 });

    const fullList = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    const ordered = fullList.body as NotificationBody[];
    expect(ordered).toHaveLength(2);
    expect(ordered[0]?.taskId).toBe(secondTaskId);
    expect(ordered.every((item) => item.readAt !== null)).toBe(true);
  });

  it('bloquear y desbloquear una subtarea notifica al responsable de la tarea madre', async () => {
    const taskId = await createAssignedTask('Tarea con subtareas');
    const createdSubtask = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}/subtasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Paso 1' });
    expect(createdSubtask.status).toBe(201);
    const subtaskId = createdSubtask.body.id as string;

    const blocked = await request(server)
      .patch(
        `/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}/subtasks/${subtaskId}`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'BLOCKED', blockedReason: 'Falta acceso' });
    expect(blocked.status).toBe(200);

    const unblocked = await request(server)
      .patch(
        `/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}/subtasks/${subtaskId}`,
      )
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'IN_PROGRESS' });
    expect(unblocked.status).toBe(200);

    const list = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    const forTask = (list.body as NotificationBody[]).filter((item) => item.taskId === taskId);
    expect(forTask.map((item) => item.type).sort()).toEqual([
      'SUBTASK_BLOCKED',
      'SUBTASK_UNBLOCKED',
      'TASK_ASSIGNED',
    ]);
    const blockedNotification = forTask.find((item) => item.type === 'SUBTASK_BLOCKED');
    const unblockedNotification = forTask.find((item) => item.type === 'SUBTASK_UNBLOCKED');
    expect(blockedNotification).toMatchObject({
      subtaskId,
      title: 'Subtarea bloqueada',
      body: 'Paso 1: Falta acceso',
    });
    expect(unblockedNotification).toMatchObject({
      subtaskId,
      title: 'Subtarea desbloqueada',
      body: 'Paso 1',
    });

    const count = await request(server)
      .get('/api/v1/me/notifications/unread-count')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(count.body).toEqual({ count: 3 });
  });

  it('el cambio de responsable notifica al nuevo y no al actor', async () => {
    const taskId = await createAssignedTask('Reasignable', ownerId);
    // Asignada al owner: no se notificó a sí mismo.
    const afterCreate = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(afterCreate.body).toEqual([]);

    const reassigned = await request(server)
      .patch(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ assigneeId: memberId });
    expect(reassigned.status).toBe(200);

    const memberList = await request(server)
      .get('/api/v1/me/notifications')
      .set('Authorization', `Bearer ${memberToken}`);
    expect(
      (memberList.body as NotificationBody[]).some(
        (item) => item.taskId === taskId && item.type === 'TASK_ASSIGNED',
      ),
    ).toBe(true);
  });
});
