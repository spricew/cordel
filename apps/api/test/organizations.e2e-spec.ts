import type { INestApplication } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import type { Server } from 'node:http';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import request from 'supertest';
import type { AuditAction } from '@cordel/types';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  cleanupEmailFiles,
  cleanupTenantData,
  createTestApp,
  registerAndLogin,
} from './e2e-helpers.js';

/* supertest (superagent) tipa body como any: se consume con aserciones
 * concretas y nunca se propaga. */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */

const storageDir = process.env.STORAGE_DIR ?? path.resolve(process.cwd(), 'storage', 'attachments');

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

describe('Organizaciones y membresías (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;

  const ts = Date.now().toString(36);
  const prefix = `org-${ts}`;
  const mainSlug = `${prefix}-main`;
  const transferSlug = `${prefix}-transfer`;
  const teamSlug = `${prefix}-team`;

  let ownerId: string;
  let ownerToken: string;
  let adminId: string;
  let adminToken: string;
  let memberId: string;
  let memberToken: string;
  let member2Id: string;
  let member2Token: string;
  let outsiderToken: string;
  let orgId: string;
  let coreTeamId: string;
  const createdFiles = new Set<string>();

  // Usuarios de bloques independientes (límite, rename, transferencia).
  let renameOwnerToken: string;
  let limitOwnerToken: string;
  let townerId: string;
  let townerToken: string;
  let tadminId: string;
  let tadminToken: string;
  let tmemberId: string;
  let tmemberToken: string;
  let toutsiderToken: string;
  let transferOrgId: string;
  let transferTeamIds: string[];
  let transferTaskId: string;
  let transferSubtaskId: string;
  let transferAttachmentId: string;
  let transferFileKey: string;

  function orgUrl(slug: string): string {
    return `/api/v1/organizations/${slug}`;
  }

  async function waitForAudit(where: {
    organizationId: string;
    action: AuditAction;
    entityId?: string;
  }): Promise<unknown> {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const row = await prisma.auditLog.findFirst({ where });
      if (row !== null) return row;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return null;
  }

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    server = ctx.server;
    prisma = ctx.prisma;

    const owner = await registerAndLogin(server, `${prefix}-owner@cordel.test`, 'Owner Org');
    ownerId = owner.id;
    ownerToken = owner.token;
    const admin = await registerAndLogin(server, `${prefix}-admin@cordel.test`, 'Admin Org');
    adminId = admin.id;
    adminToken = admin.token;
    const member = await registerAndLogin(server, `${prefix}-member@cordel.test`, 'Member Org');
    memberId = member.id;
    memberToken = member.token;
    const member2 = await registerAndLogin(server, `${prefix}-member2@cordel.test`, 'Member2 Org');
    member2Id = member2.id;
    member2Token = member2.token;
    const outsider = await registerAndLogin(
      server,
      `${prefix}-outsider@cordel.test`,
      'Outsider Org',
    );
    outsiderToken = outsider.token;
    const renameOwner = await registerAndLogin(
      server,
      `${prefix}-rename@cordel.test`,
      'Rename Org',
    );
    renameOwnerToken = renameOwner.token;
    const limitOwner = await registerAndLogin(server, `${prefix}-limit@cordel.test`, 'Limit Org');
    limitOwnerToken = limitOwner.token;
    const towner = await registerAndLogin(server, `${prefix}-towner@cordel.test`, 'Towner');
    townerId = towner.id;
    townerToken = towner.token;
    const tadmin = await registerAndLogin(server, `${prefix}-tadmin@cordel.test`, 'Tadmin');
    tadminId = tadmin.id;
    tadminToken = tadmin.token;
    const tmember = await registerAndLogin(server, `${prefix}-tmember@cordel.test`, 'Tmember');
    tmemberId = tmember.id;
    tmemberToken = tmember.token;
    const toutsider = await registerAndLogin(
      server,
      `${prefix}-toutsider@cordel.test`,
      'Toutsider',
    );
    toutsiderToken = toutsider.token;

    // Organización principal con equipo y roles variados.
    const created = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Org Principal', slug: mainSlug });
    expect(created.status).toBe(201);
    orgId = created.body.id as string;

    const team = await request(server)
      .post(`${orgUrl(mainSlug)}/teams`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Equipo Core', slug: teamSlug });
    expect(team.status).toBe(201);
    const teamRow = await prisma.team.findFirstOrThrow({
      where: { organizationId: orgId, slug: teamSlug },
    });
    coreTeamId = teamRow.id;

    await prisma.membership.create({
      data: { userId: adminId, organizationId: orgId, role: 'ADMIN' },
    });
    await prisma.membership.create({
      data: { userId: memberId, organizationId: orgId, role: 'MEMBER' },
    });
    await prisma.membership.create({
      data: { userId: member2Id, organizationId: orgId, role: 'MEMBER' },
    });
    await prisma.teamMember.create({
      data: { userId: adminId, teamId: coreTeamId, role: 'ADMIN' },
    });
    await prisma.teamMember.create({
      data: { userId: memberId, teamId: coreTeamId, role: 'MEMBER' },
    });
    await prisma.teamMember.create({
      data: { userId: member2Id, teamId: coreTeamId, role: 'MEMBER' },
    });

    // Organización de transferencia con datos en cascada.
    const transfer = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ name: 'Org Transferencia', slug: transferSlug });
    expect(transfer.status).toBe(201);
    transferOrgId = transfer.body.id as string;

    for (const slug of [`${prefix}-core`, `${prefix}-ops`]) {
      const createdTeam = await request(server)
        .post(`${orgUrl(transferSlug)}/teams`)
        .set('Authorization', `Bearer ${townerToken}`)
        .send({ name: `Equipo ${slug}`, slug });
      expect(createdTeam.status).toBe(201);
    }
    const transferTeams = await prisma.team.findMany({
      where: { organizationId: transferOrgId },
    });
    transferTeamIds = transferTeams.map((team) => team.id);
    const core = transferTeams.find((team) => team.slug === `${prefix}-core`);
    if (core === undefined) throw new Error('Falta el equipo core de la transferencia');
    await prisma.membership.create({
      data: { userId: tadminId, organizationId: transferOrgId, role: 'ADMIN' },
    });
    await prisma.membership.create({
      data: { userId: tmemberId, organizationId: transferOrgId, role: 'MEMBER' },
    });
    await prisma.teamMember.create({
      data: { userId: tadminId, teamId: core.id, role: 'ADMIN' },
    });
    await prisma.teamMember.create({
      data: { userId: tmemberId, teamId: core.id, role: 'MEMBER' },
    });

    const transferTask = await request(server)
      .post(`${orgUrl(transferSlug)}/teams/${prefix}-core/tasks`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ title: 'Tarea de la transferencia', assigneeId: tmemberId });
    expect(transferTask.status).toBe(201);
    transferTaskId = transferTask.body.id as string;
    const transferSubtask = await request(server)
      .post(`${orgUrl(transferSlug)}/teams/${prefix}-core/tasks/${transferTaskId}/subtasks`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ title: 'Subtarea de la transferencia' });
    expect(transferSubtask.status).toBe(201);
    transferSubtaskId = transferSubtask.body.id as string;
    const comment = await request(server)
      .post(`${orgUrl(transferSlug)}/teams/${prefix}-core/tasks/${transferTaskId}/comments`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ body: 'Comentario que se borra con la organización' });
    expect(comment.status).toBe(201);
    const attachment = await request(server)
      .post(`${orgUrl(transferSlug)}/teams/${prefix}-core/tasks/${transferTaskId}/attachments`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({
        fileName: 'org-cascade.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('se borra con la organización').toString('base64'),
      });
    expect(attachment.status).toBe(201);
    transferAttachmentId = attachment.body.id as string;
    transferFileKey = attachment.body.storageKey as string;
    createdFiles.add(transferFileKey);
    expect(existsSync(path.join(storageDir, transferFileKey))).toBe(true);

    await prisma.invitation.create({
      data: {
        organizationId: transferOrgId,
        email: `${prefix}-invited@cordel.test`,
        role: 'MEMBER',
        tokenHash: hashToken(`${prefix}-invite-transfer`),
        pendingKey: `${transferOrgId}:${prefix}-invited@cordel.test`,
        invitedById: townerId,
        sentAt: new Date(),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });
  });

  afterAll(async () => {
    const leftovers = await cleanupTenantData(prisma, prefix);
    for (const key of [...leftovers, ...createdFiles]) {
      await unlink(path.join(storageDir, key)).catch(() => undefined);
    }
    await app.close();
    await cleanupEmailFiles(prefix);
  });

  it('sin sesión responde 401 en todas las rutas de organizaciones', async () => {
    const requests = [
      request(server).get('/api/v1/organizations'),
      request(server).get(orgUrl(mainSlug)),
      request(server).get(`${orgUrl(mainSlug)}/members`),
      request(server).post('/api/v1/organizations').send({ name: 'X', slug: 'xxx' }),
      request(server).patch(orgUrl(mainSlug)).send({ name: 'X' }),
      request(server).delete(orgUrl(mainSlug)),
      request(server)
        .patch(`${orgUrl(mainSlug)}/members/${memberId}`)
        .send({ role: 'ADMIN' }),
      request(server).delete(`${orgUrl(mainSlug)}/members/${memberId}`),
      request(server)
        .post(`${orgUrl(mainSlug)}/transfer-ownership`)
        .send({ userId: memberId }),
    ];
    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it('crea la organización y rechaza duplicados y DTO inválido', async () => {
    const duplicated = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Otra', slug: mainSlug });
    expect(duplicated.status).toBe(409);
    expect(duplicated.body.message).toBe('Slug ya registrado');

    const invalidSlug = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Inválida', slug: '-mal-slug' });
    const shortName = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'x', slug: `${prefix}-corta` });
    const extra = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Extra', slug: `${prefix}-extra`, ownerId: 'otro' });
    expect(invalidSlug.status).toBe(400);
    expect(shortName.status).toBe(400);
    expect(extra.status).toBe(400);
  });

  it('respeta el límite free de 3 organizaciones por usuario', async () => {
    for (let index = 1; index <= 3; index += 1) {
      const res = await request(server)
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${limitOwnerToken}`)
        .send({ name: `Org Límite ${index}`, slug: `${prefix}-limit-${index}` });
      expect(res.status).toBe(201);
    }
    const blocked = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${limitOwnerToken}`)
      .send({ name: 'Org Límite 4', slug: `${prefix}-limit-4` });
    expect(blocked.status).toBe(403);
    expect(blocked.body.message).toBe('Límite de organizaciones alcanzado');

    const list = await request(server)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${limitOwnerToken}`);
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(3);
  });

  it('lista mis organizaciones con rol y contadores, sin filtrar ajenas', async () => {
    const ownerList = await request(server)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerList.status).toBe(200);
    const mine = (ownerList.body as Array<Record<string, unknown>>).find(
      (row) => row.slug === mainSlug,
    );
    expect(mine).toMatchObject({
      id: orgId,
      name: 'Org Principal',
      slug: mainSlug,
      ownerId,
      role: 'OWNER',
      memberCount: 4,
      teamCount: 1,
    });

    for (const [token, role] of [
      [adminToken, 'ADMIN'],
      [memberToken, 'MEMBER'],
    ] as Array<[string, string]>) {
      const res = await request(server)
        .get('/api/v1/organizations')
        .set('Authorization', `Bearer ${token}`);
      const row = (res.body as Array<Record<string, unknown>>).find(
        (item) => item.slug === mainSlug,
      );
      expect(row?.role).toBe(role);
    }

    const outsiderList = await request(server)
      .get('/api/v1/organizations')
      .set('Authorization', `Bearer ${outsiderToken}`);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body).toEqual([]);
  });

  it('muestra detalle y miembros solo a quien pertenece a la organización', async () => {
    const detail = await request(server)
      .get(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${memberToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({ id: orgId, slug: mainSlug, ownerId });
    expect(typeof detail.body.createdAt).toBe('string');

    const members = await request(server)
      .get(`${orgUrl(mainSlug)}/members`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(members.status).toBe(200);
    const rows = members.body as Array<{
      userId: string;
      role: string;
      user: { id: string; email: string; name: string };
    }>;
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.userId)).toEqual([ownerId, adminId, memberId, member2Id]);
    expect(rows[0]?.role).toBe('OWNER');
    expect(rows.find((row) => row.userId === adminId)?.role).toBe('ADMIN');
    expect(rows.find((row) => row.userId === memberId)?.user.email).toBe(
      `${prefix}-member@cordel.test`,
    );

    const outsiderDetail = await request(server)
      .get(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${outsiderToken}`);
    const outsiderMembers = await request(server)
      .get(`${orgUrl(mainSlug)}/members`)
      .set('Authorization', `Bearer ${outsiderToken}`);
    const ghost = await request(server)
      .get(orgUrl(`${prefix}-fantasma`))
      .set('Authorization', `Bearer ${ownerToken}`);
    for (const res of [outsiderDetail, outsiderMembers, ghost]) {
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Organización no encontrada');
    }
  });

  it('actualiza nombre (ADMIN/OWNER) y slug con 409 en duplicados', async () => {
    const memberPatch = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ name: 'No puede' });
    expect(memberPatch.status).toBe(403);
    expect(memberPatch.body.message).toBe('No tienes permiso para esta acción');

    const outsiderPatch = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ name: 'Tampoco' });
    expect(outsiderPatch.status).toBe(404);

    const adminPatch = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Org Principal Renombrada' });
    expect(adminPatch.status).toBe(200);
    expect(adminPatch.body).toMatchObject({ id: orgId, name: 'Org Principal Renombrada' });
    expect(
      await waitForAudit({
        organizationId: orgId,
        action: 'ORG_UPDATED',
        entityId: orgId,
      }),
    ).not.toBeNull();

    const emptyPatch = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});
    expect(emptyPatch.status).toBe(400);
    expect(emptyPatch.body.message).toBe('No hay cambios para aplicar');

    const invalidName = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'x' });
    const invalidSlug = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ slug: 'Mal Slug' });
    const extraField = await request(server)
      .patch(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Válido', ownerId: 'otro' });
    expect(invalidName.status).toBe(400);
    expect(invalidSlug.status).toBe(400);
    expect(extraField.status).toBe(400);

    // Cambio de slug en una organización propia del usuario rename.
    const created = await request(server)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${renameOwnerToken}`)
      .send({ name: 'Org Rename', slug: `${prefix}-rename` });
    expect(created.status).toBe(201);
    const taken = await request(server)
      .patch(orgUrl(`${prefix}-rename`))
      .set('Authorization', `Bearer ${renameOwnerToken}`)
      .send({ slug: mainSlug });
    expect(taken.status).toBe(409);
    expect(taken.body.message).toBe('Slug ya registrado');

    const renamed = await request(server)
      .patch(orgUrl(`${prefix}-rename`))
      .set('Authorization', `Bearer ${renameOwnerToken}`)
      .send({ slug: `${prefix}-renamed` });
    expect(renamed.status).toBe(200);
    expect(renamed.body.slug).toBe(`${prefix}-renamed`);
    const oldSlug = await request(server)
      .get(orgUrl(`${prefix}-rename`))
      .set('Authorization', `Bearer ${renameOwnerToken}`);
    const newSlug = await request(server)
      .get(orgUrl(`${prefix}-renamed`))
      .set('Authorization', `Bearer ${renameOwnerToken}`);
    expect(oldSlug.status).toBe(404);
    expect(newSlug.status).toBe(200);
  });

  it('cambia roles de miembros con reglas de auto-rol y OWNER', async () => {
    const memberAttempt = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ role: 'ADMIN' });
    expect(memberAttempt.status).toBe(403);

    const selfChange = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'ADMIN' });
    expect(selfChange.status).toBe(400);
    expect(selfChange.body.message).toBe('No puedes cambiar tu propio rol');

    const ownerChangeByAdmin = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${ownerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ADMIN' });
    expect(ownerChangeByAdmin.status).toBe(409);
    expect(ownerChangeByAdmin.body.message).toBe(
      'Transfiere la propiedad antes de cambiar el rol del propietario',
    );

    const ghost = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/usuario-inexistente`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'ADMIN' });
    expect(ghost.status).toBe(404);
    expect(ghost.body.message).toBe('Miembro no encontrado');

    const invalidRole = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'OWNER' });
    const extraField = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'ADMIN', organizationId: orgId });
    expect(invalidRole.status).toBe(400);
    expect(extraField.status).toBe(400);

    const sameRole = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'MEMBER' });
    expect(sameRole.status).toBe(200);
    expect(sameRole.body.role).toBe('MEMBER');

    const promoted = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${memberId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ role: 'ADMIN' });
    expect(promoted.status).toBe(200);
    expect(promoted.body).toMatchObject({
      userId: memberId,
      organizationId: orgId,
      role: 'ADMIN',
    });
    expect(
      await waitForAudit({
        organizationId: orgId,
        action: 'MEMBER_ROLE_CHANGED',
        entityId: memberId,
      }),
    ).not.toBeNull();

    const demoted = await request(server)
      .patch(`${orgUrl(mainSlug)}/members/${memberId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'MEMBER' });
    expect(demoted.status).toBe(200);
    expect(demoted.body.role).toBe('MEMBER');
  });

  it('quita miembros limpiando equipo, tareas asignadas y notificaciones', async () => {
    const memberAttempt = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${memberToken}`);
    expect(memberAttempt.status).toBe(403);

    const selfRemove = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/${ownerId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(selfRemove.status).toBe(400);
    expect(selfRemove.body.message).toBe('No puedes quitarte a ti mismo de la organización');

    const removeOwner = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/${ownerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(removeOwner.status).toBe(409);
    expect(removeOwner.body.message).toBe('Transfiere la propiedad antes de quitar al propietario');

    const ghost = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/usuario-inexistente`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ghost.status).toBe(404);

    const task = await request(server)
      .post(`${orgUrl(mainSlug)}/teams/${teamSlug}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Tarea asignada a member2', assigneeId: member2Id });
    expect(task.status).toBe(201);
    const taskId = task.body.id as string;
    expect(
      await prisma.notification.count({
        where: { organizationId: orgId, userId: member2Id },
      }),
    ).toBe(1);

    const removed = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removed.status).toBe(204);

    expect(
      await prisma.membership.findUnique({
        where: { userId_organizationId: { userId: member2Id, organizationId: orgId } },
      }),
    ).toBeNull();
    expect(
      await prisma.teamMember.findFirst({
        where: { userId: member2Id, team: { organizationId: orgId } },
      }),
    ).toBeNull();
    expect(
      await prisma.notification.count({
        where: { organizationId: orgId, userId: member2Id },
      }),
    ).toBe(0);
    const updatedTask = await prisma.task.findUniqueOrThrow({ where: { id: taskId } });
    expect(updatedTask.assigneeId).toBeNull();
    expect(await prisma.user.findUnique({ where: { id: member2Id } })).not.toBeNull();
    expect(
      await waitForAudit({
        organizationId: orgId,
        action: 'MEMBER_REMOVED',
        entityId: member2Id,
      }),
    ).not.toBeNull();

    const member2After = await request(server)
      .get(orgUrl(mainSlug))
      .set('Authorization', `Bearer ${member2Token}`);
    expect(member2After.status).toBe(404);
    const removeAgain = await request(server)
      .delete(`${orgUrl(mainSlug)}/members/${member2Id}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(removeAgain.status).toBe(404);
  });

  it('transfiere la propiedad solo desde el OWNER y actualiza roles en org y equipos', async () => {
    const notOwner = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${tadminToken}`)
      .send({ userId: tmemberId });
    expect(notOwner.status).toBe(403);
    expect(notOwner.body.message).toBe('Solo el propietario puede transferir la organización');

    const self = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ userId: townerId });
    expect(self.status).toBe(400);
    expect(self.body.message).toBe('La organización ya te pertenece');

    const ghostTarget = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ userId: 'usuario-que-no-pertenece' });
    const extra = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ userId: tmemberId, ownerId: townerId });
    expect(extra.status).toBe(400);

    // El token de outsider no pertenece a la org: el service responde 404.
    const targetId = (
      await prisma.user.findUniqueOrThrow({ where: { email: `${prefix}-toutsider@cordel.test` } })
    ).id;
    const realOutsider = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ userId: targetId });
    expect(ghostTarget.status).toBe(404);
    expect(realOutsider.status).toBe(404);
    expect(realOutsider.body.message).toBe('La persona no pertenece a la organización');

    const transfer = await request(server)
      .post(`${orgUrl(transferSlug)}/transfer-ownership`)
      .set('Authorization', `Bearer ${townerToken}`)
      .send({ userId: tmemberId });
    expect(transfer.status).toBe(201);
    expect(transfer.body).toMatchObject({ id: transferOrgId, ownerId: tmemberId });

    const newOwnerMembership = await prisma.membership.findUniqueOrThrow({
      where: {
        userId_organizationId: { userId: tmemberId, organizationId: transferOrgId },
      },
    });
    const oldOwnerMembership = await prisma.membership.findUniqueOrThrow({
      where: { userId_organizationId: { userId: townerId, organizationId: transferOrgId } },
    });
    expect(newOwnerMembership.role).toBe('OWNER');
    expect(oldOwnerMembership.role).toBe('ADMIN');

    const teams = await prisma.team.findMany({ where: { organizationId: transferOrgId } });
    expect(teams).toHaveLength(2);
    for (const team of teams) {
      const newOwnerTeam = await prisma.teamMember.findUnique({
        where: { teamId_userId: { teamId: team.id, userId: tmemberId } },
      });
      expect(newOwnerTeam?.role).toBe('OWNER');
      const oldOwnerTeam = await prisma.teamMember.findUnique({
        where: { teamId_userId: { teamId: team.id, userId: townerId } },
      });
      expect(oldOwnerTeam?.role).toBe('ADMIN');
    }

    expect(
      await waitForAudit({
        organizationId: transferOrgId,
        action: 'OWNERSHIP_TRANSFERRED',
        entityId: transferOrgId,
      }),
    ).not.toBeNull();
  });

  it('solo el OWNER borra la organización: cascada completa y archivos', async () => {
    const outsiderDelete = await request(server)
      .delete(orgUrl(transferSlug))
      .set('Authorization', `Bearer ${toutsiderToken}`);
    expect(outsiderDelete.status).toBe(404);

    const adminDelete = await request(server)
      .delete(orgUrl(transferSlug))
      .set('Authorization', `Bearer ${tadminToken}`);
    expect(adminDelete.status).toBe(403);
    expect(adminDelete.body.message).toBe('No tienes permiso para esta acción');

    // El antiguo OWNER ahora es ADMIN: tampoco puede borrar.
    const oldOwnerDelete = await request(server)
      .delete(orgUrl(transferSlug))
      .set('Authorization', `Bearer ${townerToken}`);
    expect(oldOwnerDelete.status).toBe(403);

    const removed = await request(server)
      .delete(orgUrl(transferSlug))
      .set('Authorization', `Bearer ${tmemberToken}`);
    expect(removed.status).toBe(204);

    expect(await prisma.organization.findUnique({ where: { id: transferOrgId } })).toBeNull();
    expect(await prisma.membership.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.team.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.teamMember.count({ where: { teamId: { in: transferTeamIds } } })).toBe(0);
    expect(await prisma.task.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.subtask.count({ where: { taskId: transferTaskId } })).toBe(0);
    expect(await prisma.subtask.count({ where: { id: transferSubtaskId } })).toBe(0);
    expect(await prisma.comment.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.attachment.findUnique({ where: { id: transferAttachmentId } })).toBeNull();
    expect(await prisma.notification.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.invitation.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { organizationId: transferOrgId } })).toBe(0);
    expect(existsSync(path.join(storageDir, transferFileKey))).toBe(false);

    const afterDelete = await request(server)
      .get(orgUrl(transferSlug))
      .set('Authorization', `Bearer ${tmemberToken}`);
    expect(afterDelete.status).toBe(404);
  });
});
