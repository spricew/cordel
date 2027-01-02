import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { cleanupTenantData, createTestApp, registerAndLogin } from './e2e-helpers.js';

/* supertest (superagent) tipa body como any: se consume con aserciones
 * concretas y nunca se propaga. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

interface CommentBody {
  id: string;
  organizationId: string;
  teamId: string;
  taskId: string | null;
  subtaskId: string | null;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

describe('Comentarios (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const ts = Date.now().toString(36);
  const prefix = `cmt-${ts}`;
  const orgSlug = `${prefix}-org`;
  const teamSlug = `${prefix}-team`;

  let ownerId: string;
  let ownerToken: string;
  let memberId: string;
  let memberToken: string;
  let visitorToken: string;
  let rivalToken: string;
  let orgId: string;
  let taskId: string;
  let subtaskId: string;
  let otherTaskId: string;
  let otherSubtaskId: string;

  function commentsUrl(task = taskId): string {
    return `/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${task}/comments`;
  }

  function subtaskCommentsUrl(task = taskId, subtask = subtaskId): string {
    return `/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${task}/subtasks/${subtask}/comments`;
  }

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    server = ctx.server;
    prisma = ctx.prisma;

    const owner = await registerAndLogin(server, `${prefix}-owner@cordel.test`, 'Owner Cmt');
    ownerId = owner.id;
    ownerToken = owner.token;
    const member = await registerAndLogin(server, `${prefix}-member@cordel.test`, 'Member Cmt');
    memberId = member.id;
    memberToken = member.token;
    const visitor = await registerAndLogin(server, `${prefix}-visitor@cordel.test`, 'Visitor Cmt');
    visitorToken = visitor.token;
    const rival = await registerAndLogin(server, `${prefix}-rival@cordel.test`, 'Rival Cmt');
    rivalToken = rival.token;

    await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Org Comentarios', slug: orgSlug });
    await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Equipo Cmt', slug: teamSlug });

    const org = await prisma.organization.findUniqueOrThrow({ where: { slug: orgSlug } });
    orgId = org.id;
    const team = await prisma.team.findFirstOrThrow({
      where: { organizationId: orgId, slug: teamSlug },
    });
    await prisma.membership.create({
      data: { userId: memberId, organizationId: orgId, role: 'MEMBER' },
    });
    await prisma.teamMember.create({
      data: { userId: memberId, teamId: team.id, role: 'MEMBER' },
    });
    await prisma.membership.create({
      data: { userId: visitor.id, organizationId: orgId, role: 'MEMBER' },
    });

    const task = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Tarea con comentarios' });
    expect(task.status).toBe(201);
    taskId = task.body.id as string;
    const subtask = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}/subtasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Subtarea con comentarios' });
    expect(subtask.status).toBe(201);
    subtaskId = subtask.body.id as string;

    const otherTask = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Otra tarea' });
    otherTaskId = otherTask.body.id as string;
    const otherSubtask = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${otherTaskId}/subtasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Subtarea de otra tarea' });
    otherSubtaskId = otherSubtask.body.id as string;
  });

  afterAll(async () => {
    await cleanupTenantData(prisma, prefix);
    await app.close();
  });

  it('sin sesión responde 401 y valida el DTO', async () => {
    const unauthenticated = await request(server).get(commentsUrl());
    const unauthenticatedWrite = await request(server).post(commentsUrl()).send({ body: 'Hola' });
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticatedWrite.status).toBe(401);

    const blank = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: '   ' });
    const extra = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Hola', authorId: 'otro' });
    const tooLong = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'x'.repeat(2001) });
    expect(blank.status).toBe(400);
    expect(extra.status).toBe(400);
    expect(tooLong.status).toBe(400);
  });

  it('crea y lista comentarios de tarea y de subtarea por separado', async () => {
    const onTask = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Comentario de tarea' });
    expect(onTask.status).toBe(201);
    expect(onTask.body).toMatchObject({
      organizationId: orgId,
      taskId,
      subtaskId: null,
      authorId: ownerId,
      body: 'Comentario de tarea',
    });
    expect(typeof onTask.body.createdAt).toBe('string');

    const onSubtask = await request(server)
      .post(subtaskCommentsUrl())
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ body: 'Comentario de subtarea' });
    expect(onSubtask.status).toBe(201);
    expect(onSubtask.body).toMatchObject({
      taskId: null,
      subtaskId,
      authorId: memberId,
      body: 'Comentario de subtarea',
    });

    const secondOnTask = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ body: 'Segundo comentario de tarea' });
    expect(secondOnTask.status).toBe(201);

    const taskList = await request(server)
      .get(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(taskList.status).toBe(200);
    const taskComments = taskList.body as CommentBody[];
    expect(taskComments.map((comment) => comment.body)).toEqual([
      'Comentario de tarea',
      'Segundo comentario de tarea',
    ]);

    const subtaskList = await request(server)
      .get(subtaskCommentsUrl())
      .set('Authorization', `Bearer ${memberToken}`);
    expect(subtaskList.status).toBe(200);
    expect((subtaskList.body as CommentBody[]).map((comment) => comment.body)).toEqual([
      'Comentario de subtarea',
    ]);

    const mismatch = await request(server)
      .post(subtaskCommentsUrl(taskId, otherSubtaskId))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'No corresponde' });
    expect(mismatch.status).toBe(404);
    expect(mismatch.body.message).toBe('Subtarea no encontrada');
  });

  it('aisla por equipo y por organización', async () => {
    const visitorRead = await request(server)
      .get(commentsUrl())
      .set('Authorization', `Bearer ${visitorToken}`);
    const visitorWrite = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${visitorToken}`)
      .send({ body: 'Sin equipo' });
    expect(visitorRead.status).toBe(403);
    expect(visitorWrite.status).toBe(403);
    expect(visitorRead.body.message).toBe('No eres miembro de este equipo');

    const rivalRead = await request(server)
      .get(commentsUrl())
      .set('Authorization', `Bearer ${rivalToken}`);
    const rivalWrite = await request(server)
      .post(commentsUrl())
      .set('Authorization', `Bearer ${rivalToken}`)
      .send({ body: 'Otra org' });
    expect(rivalRead.status).toBe(404);
    expect(rivalWrite.status).toBe(404);
    expect(rivalRead.body.message).toBe('Organización no encontrada');

    const ghostTask = await request(server)
      .get(commentsUrl('tarea-que-no-existe'))
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ghostTask.status).toBe(404);
    expect(ghostTask.body.message).toBe('Tarea no encontrada');
  });

  it('solo el autor edita o elimina su comentario', async () => {
    const list = await request(server)
      .get(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`);
    const [ownerComment, memberComment] = list.body as CommentBody[];
    if (ownerComment === undefined || memberComment === undefined) {
      throw new Error('Faltan comentarios de la prueba anterior');
    }

    const editForeign = await request(server)
      .patch(`${commentsUrl()}/${ownerComment.id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ body: 'Intento de edición' });
    expect(editForeign.status).toBe(403);
    expect(editForeign.body.message).toBe('Solo el autor puede editar su comentario');

    const deleteForeign = await request(server)
      .delete(`${commentsUrl()}/${memberComment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(deleteForeign.status).toBe(403);
    expect(deleteForeign.body.message).toBe('Solo el autor puede eliminar su comentario');

    const edited = await request(server)
      .patch(`${commentsUrl()}/${ownerComment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Editado por su autor' });
    expect(edited.status).toBe(200);
    expect(edited.body.body).toBe('Editado por su autor');

    const blankEdit = await request(server)
      .patch(`${commentsUrl()}/${ownerComment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: '   ' });
    expect(blankEdit.status).toBe(400);

    const deleted = await request(server)
      .delete(`${commentsUrl()}/${memberComment.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(deleted.status).toBe(204);

    const deleteAgain = await request(server)
      .delete(`${commentsUrl()}/${memberComment.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(deleteAgain.status).toBe(404);

    const remaining = await request(server)
      .get(commentsUrl())
      .set('Authorization', `Bearer ${ownerToken}`);
    expect((remaining.body as CommentBody[]).map((comment) => comment.body)).toEqual([
      'Editado por su autor',
    ]);

    const subtaskList = await request(server)
      .get(subtaskCommentsUrl())
      .set('Authorization', `Bearer ${memberToken}`);
    const [subtaskComment] = subtaskList.body as CommentBody[];
    if (subtaskComment === undefined) throw new Error('Falta el comentario de subtarea');
    const deleteOwnSubtask = await request(server)
      .delete(`${commentsUrl()}/${subtaskComment.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(deleteOwnSubtask.status).toBe(204);
  });

  it('borrar la tarea elimina también sus comentarios y los de sus subtareas', async () => {
    const onTask = await request(server)
      .post(commentsUrl(otherTaskId))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'Se borrará con la tarea' });
    const onSubtask = await request(server)
      .post(subtaskCommentsUrl(otherTaskId, otherSubtaskId))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ body: 'También se borrará' });
    expect(onTask.status).toBe(201);
    expect(onSubtask.status).toBe(201);

    const removed = await request(server)
      .delete(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${otherTaskId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);

    const leftovers = await prisma.comment.findMany({
      where: {
        OR: [{ taskId: otherTaskId }, { subtaskId: otherSubtaskId }],
      },
    });
    expect(leftovers).toHaveLength(0);
  });
});
