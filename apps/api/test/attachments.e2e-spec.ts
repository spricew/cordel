import type { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import type { Server } from 'node:http';
import * as path from 'node:path';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { cleanupTenantData, createTestApp, registerAndLogin } from './e2e-helpers.js';

/* supertest (superagent) tipa body como any: se consume con aserciones
 * concretas y nunca se propaga. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

interface AttachmentBody {
  id: string;
  organizationId: string;
  teamId: string;
  taskId: string | null;
  subtaskId: string | null;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: string;
}

function binaryParser(
  res: NodeJS.ReadableStream,
  callback: (err: Error | null, body: Buffer) => void,
): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
}

describe('Adjuntos (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const ts = Date.now().toString(36);
  const prefix = `att-${ts}`;
  const orgSlug = `${prefix}-org`;
  const teamSlug = `${prefix}-team`;
  const storageDir =
    process.env.STORAGE_DIR ?? path.resolve(process.cwd(), 'storage', 'attachments');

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
  const createdKeys = new Set<string>();

  let taskAttachment: AttachmentBody;
  let subtaskAttachment: AttachmentBody;

  function taskUrl(id = taskId): string {
    return `/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks/${id}`;
  }

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    server = ctx.server;
    prisma = ctx.prisma;

    const owner = await registerAndLogin(server, `${prefix}-owner@cordel.test`, 'Owner Att');
    ownerId = owner.id;
    ownerToken = owner.token;
    const member = await registerAndLogin(server, `${prefix}-member@cordel.test`, 'Member Att');
    memberId = member.id;
    memberToken = member.token;
    const visitor = await registerAndLogin(server, `${prefix}-visitor@cordel.test`, 'Visitor Att');
    visitorToken = visitor.token;
    const rival = await registerAndLogin(server, `${prefix}-rival@cordel.test`, 'Rival Att');
    rivalToken = rival.token;

    await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Org Adjuntos', slug: orgSlug });
    await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Equipo Adjuntos', slug: teamSlug });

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
      .send({ title: 'Tarea con adjuntos' });
    expect(task.status).toBe(201);
    taskId = task.body.id as string;
    const subtask = await request(server)
      .post(`${taskUrl()}/subtasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Subtarea con adjuntos' });
    expect(subtask.status).toBe(201);
    subtaskId = subtask.body.id as string;
    const otherTask = await request(server)
      .post(`/api/v1/organizations/${orgSlug}/teams/${teamSlug}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Otra tarea' });
    expect(otherTask.status).toBe(201);
    otherTaskId = otherTask.body.id as string;
  });

  afterAll(async () => {
    const leftovers = await cleanupTenantData(prisma, prefix);
    for (const key of [...leftovers, ...createdKeys]) {
      await unlink(path.join(storageDir, key)).catch(() => undefined);
    }
    await app.close();
  });

  it('exige sesión y valida el DTO antes de tocar el almacén', async () => {
    const unauthenticated = await request(server).get(`${taskUrl()}/attachments`);
    const unauthenticatedUpload = await request(server)
      .post(`${taskUrl()}/attachments`)
      .send({
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('hola').toString('base64'),
      });
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticatedUpload.status).toBe(401);

    const validBody = {
      fileName: 'nota.txt',
      mimeType: 'text/plain',
      contentBase64: Buffer.from('hola').toString('base64'),
    };
    const blankName = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...validBody, fileName: '   ' });
    const badMime = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...validBody, mimeType: 'no-es-mime' });
    const badBase64 = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...validBody, contentBase64: 'esto no es base64!!' });
    const extraField = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...validBody, uploadedById: 'otro' });

    expect(blankName.status).toBe(400);
    expect(badMime.status).toBe(400);
    expect(badBase64.status).toBe(400);
    expect(extraField.status).toBe(400);
  });

  it('sube un adjunto a la tarea: decodifica, sanea el nombre, guarda y audita', async () => {
    const bytes = Buffer.from([0, 1, 2, 3, 250, 255]);
    const res = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: '../evidencia/final?.bin',
        mimeType: 'application/octet-stream',
        contentBase64: bytes.toString('base64'),
      });

    expect(res.status).toBe(201);
    taskAttachment = res.body as AttachmentBody;
    createdKeys.add(taskAttachment.storageKey);
    expect(taskAttachment).toMatchObject({
      organizationId: orgId,
      taskId,
      subtaskId: null,
      fileName: '.._evidencia_final_.bin',
      mimeType: 'application/octet-stream',
      sizeBytes: bytes.length,
      uploadedById: ownerId,
    });
    expect(taskAttachment.storageKey.endsWith('-.._evidencia_final_.bin')).toBe(true);
    expect(taskAttachment.storageKey).not.toContain('/');
    expect(typeof taskAttachment.createdAt).toBe('string');
    expect(existsSync(path.join(storageDir, taskAttachment.storageKey))).toBe(true);

    const audit = await prisma.auditLog.findFirst({
      where: {
        organizationId: orgId,
        action: 'ATTACHMENT_CREATED',
        entityId: taskAttachment.id,
      },
    });
    expect(audit).not.toBeNull();
    expect(audit?.actorId).toBe(ownerId);
  });

  it('sube un adjunto a la subtarea y listas separadas por nivel', async () => {
    const upload = await request(server)
      .post(`${taskUrl()}/subtasks/${subtaskId}/attachments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('nota de subtarea').toString('base64'),
      });
    expect(upload.status).toBe(201);
    subtaskAttachment = upload.body as AttachmentBody;
    createdKeys.add(subtaskAttachment.storageKey);
    expect(subtaskAttachment).toMatchObject({
      taskId: null,
      subtaskId,
      fileName: 'nota.txt',
      sizeBytes: Buffer.byteLength('nota de subtarea'),
      uploadedById: memberId,
    });

    const taskList = await request(server)
      .get(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(taskList.status).toBe(200);
    const onTask = taskList.body as AttachmentBody[];
    expect(onTask.map((row) => row.id)).toEqual([taskAttachment.id]);
    expect(onTask.some((row) => row.id === subtaskAttachment.id)).toBe(false);

    const subtaskList = await request(server)
      .get(`${taskUrl()}/subtasks/${subtaskId}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(subtaskList.status).toBe(200);
    const onSubtask = subtaskList.body as AttachmentBody[];
    expect(onSubtask.map((row) => row.id)).toEqual([subtaskAttachment.id]);
  });

  it('rechaza archivos vacíos y mayores a 5 MB', async () => {
    const empty = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'vacio.txt',
        mimeType: 'text/plain',
        contentBase64: '',
      });
    expect(empty.status).toBe(400);

    const tooBig = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'grande.bin',
        mimeType: 'application/octet-stream',
        contentBase64: Buffer.alloc(5 * 1024 * 1024 + 1, 1).toString('base64'),
      });
    expect(tooBig.status).toBe(400);
    expect(tooBig.body.message).toBe('El archivo supera el límite de 5 MB');
  }, 20000);

  it('descarga con bytes y headers correctos, incluso por la ruta de la tarea padre', async () => {
    const download = await request(server)
      .get(`${taskUrl()}/attachments/${taskAttachment.id}/download`)
      .set('Authorization', `Bearer ${memberToken}`)
      .buffer(true)
      .parse(binaryParser as never);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toBe('application/octet-stream');
    expect(download.headers['content-disposition']).toBe(
      'attachment; filename=".._evidencia_final_.bin"',
    );
    const bytes = Buffer.isBuffer(download.body)
      ? download.body
      : Buffer.from(download.body as string);
    expect(bytes).toEqual(Buffer.from([0, 1, 2, 3, 250, 255]));

    const subtaskDownload = await request(server)
      .get(`${taskUrl()}/attachments/${subtaskAttachment.id}/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(subtaskDownload.status).toBe(200);
    expect(subtaskDownload.headers['content-type']).toContain('text/plain');
    expect(subtaskDownload.headers['content-disposition']).toBe('attachment; filename="nota.txt"');
    expect(subtaskDownload.text).toBe('nota de subtarea');

    const viaWrongTask = await request(server)
      .get(`${taskUrl(otherTaskId)}/attachments/${taskAttachment.id}/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(viaWrongTask.status).toBe(404);
    expect(viaWrongTask.body.message).toBe('Adjunto no encontrado');

    const ghost = await request(server)
      .get(`${taskUrl()}/attachments/no-existe/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ghost.status).toBe(404);
  });

  it('responde 404 si el archivo falta en el almacén', async () => {
    const upload = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'efimero.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('efimero').toString('base64'),
      });
    expect(upload.status).toBe(201);
    const ephemeral = upload.body as AttachmentBody;
    createdKeys.add(ephemeral.storageKey);
    await unlink(path.join(storageDir, ephemeral.storageKey));

    const download = await request(server)
      .get(`${taskUrl()}/attachments/${ephemeral.id}/download`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(download.status).toBe(404);
    expect(download.body.message).toBe('Adjunto no encontrado');

    const removed = await request(server)
      .delete(`${taskUrl()}/attachments/${ephemeral.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);
  });

  it('aísla por organización y por equipo', async () => {
    const body = {
      fileName: 'nota.txt',
      mimeType: 'text/plain',
      contentBase64: Buffer.from('hola').toString('base64'),
    };
    const visitorList = await request(server)
      .get(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${visitorToken}`);
    const visitorUpload = await request(server)
      .post(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${visitorToken}`)
      .send(body);
    const visitorDownload = await request(server)
      .get(`${taskUrl()}/attachments/${taskAttachment.id}/download`)
      .set('Authorization', `Bearer ${visitorToken}`);
    const visitorDelete = await request(server)
      .delete(`${taskUrl()}/attachments/${taskAttachment.id}`)
      .set('Authorization', `Bearer ${visitorToken}`);
    for (const res of [visitorList, visitorUpload, visitorDownload, visitorDelete]) {
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('No eres miembro de este equipo');
    }

    const rivalList = await request(server)
      .get(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${rivalToken}`);
    const rivalDownload = await request(server)
      .get(`${taskUrl()}/attachments/${taskAttachment.id}/download`)
      .set('Authorization', `Bearer ${rivalToken}`);
    expect(rivalList.status).toBe(404);
    expect(rivalDownload.status).toBe(404);
    expect(rivalList.body.message).toBe('Organización no encontrada');

    const ghostTask = await request(server)
      .get(`${taskUrl('tarea-inexistente')}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ghostTask.status).toBe(404);
    expect(ghostTask.body.message).toBe('Tarea no encontrada');

    const ghostSubtask = await request(server)
      .post(`${taskUrl()}/subtasks/no-existe/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(body);
    expect(ghostSubtask.status).toBe(404);
    expect(ghostSubtask.body.message).toBe('Subtarea no encontrada');
  });

  it('solo quien subió puede borrar; elimina fila, archivo y audita', async () => {
    const foreign = await request(server)
      .delete(`${taskUrl()}/attachments/${taskAttachment.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(foreign.status).toBe(403);
    expect(foreign.body.message).toBe('Solo quien subió el archivo puede eliminarlo');
    expect(existsSync(path.join(storageDir, taskAttachment.storageKey))).toBe(true);

    const removed = await request(server)
      .delete(`${taskUrl()}/attachments/${taskAttachment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);
    expect(existsSync(path.join(storageDir, taskAttachment.storageKey))).toBe(false);

    const list = await request(server)
      .get(`${taskUrl()}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect((list.body as AttachmentBody[]).some((row) => row.id === taskAttachment.id)).toBe(false);

    const again = await request(server)
      .delete(`${taskUrl()}/attachments/${taskAttachment.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(again.status).toBe(404);

    const audit = await prisma.auditLog.findFirst({
      where: {
        organizationId: orgId,
        action: 'ATTACHMENT_DELETED',
        entityId: taskAttachment.id,
      },
    });
    expect(audit).not.toBeNull();

    const removedSubtask = await request(server)
      .delete(`${taskUrl()}/attachments/${subtaskAttachment.id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(removedSubtask.status).toBe(204);
    expect(existsSync(path.join(storageDir, subtaskAttachment.storageKey))).toBe(false);
  });

  it('borrar la tarea elimina sus adjuntos y los archivos del almacén', async () => {
    const upload = await request(server)
      .post(`${taskUrl(otherTaskId)}/attachments`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        fileName: 'cascada.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('se va con la tarea').toString('base64'),
      });
    expect(upload.status).toBe(201);
    const saved = upload.body as AttachmentBody;
    createdKeys.add(saved.storageKey);
    expect(existsSync(path.join(storageDir, saved.storageKey))).toBe(true);

    const removed = await request(server)
      .delete(taskUrl(otherTaskId))
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);
    expect(existsSync(path.join(storageDir, saved.storageKey))).toBe(false);
    const row = await prisma.attachment.findUnique({ where: { id: saved.id } });
    expect(row).toBeNull();
  });
});
