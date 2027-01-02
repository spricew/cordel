import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import type { AuditService } from '../audit/audit.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AttachmentsService } from './attachments.service.js';

/* Almacén real en un directorio temporal: se verifica el archivo en
 * disco además de la fila en base. Los mocks imitan la forma de Prisma. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');

interface AttachmentRow {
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
  createdAt: Date;
}

function makeAttachment(overrides: Partial<AttachmentRow> = {}): AttachmentRow {
  return {
    id: 'att_1',
    organizationId: 'org_1',
    teamId: 'team_1',
    taskId: 'task_1',
    subtaskId: null,
    fileName: 'nota.txt',
    storageKey: 'stored-nota.txt',
    mimeType: 'text/plain',
    sizeBytes: 4,
    uploadedById: 'user_uploader',
    createdAt: NOW,
    ...overrides,
  };
}

interface HarnessOptions {
  organization?: { id: string; slug: string } | null;
  team?: { id: string; organizationId: string; slug: string } | null;
  membership?: { role: string } | null;
  teamMember?: { role: string } | null;
  task?: { id: string; title: string } | null;
  subtask?: { id: string; title: string } | null;
  attachment?: AttachmentRow | null;
  attachments?: AttachmentRow[];
  createError?: Error | null;
}

const tempDirs: string[] = [];

async function createHarness(options: HarnessOptions = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'cordel-attachments-'));
  tempDirs.push(dir);
  const state = {
    organization:
      options.organization === undefined ? { id: 'org_1', slug: 'acme' } : options.organization,
    team:
      options.team === undefined
        ? { id: 'team_1', organizationId: 'org_1', slug: 'dev' }
        : options.team,
    membership: options.membership === undefined ? { role: 'MEMBER' } : options.membership,
    teamMember: options.teamMember === undefined ? { role: 'MEMBER' } : options.teamMember,
    task: options.task === undefined ? { id: 'task_1', title: 'Tarea' } : options.task,
    subtask: options.subtask === undefined ? { id: 'sub_1', title: 'Subtarea' } : options.subtask,
    attachment: options.attachment === undefined ? makeAttachment() : options.attachment,
    attachments: options.attachments ?? [makeAttachment()],
    createError: options.createError ?? null,
  };

  const prisma = {
    membership: { findFirst: vi.fn().mockImplementation(async () => state.membership) },
    organization: { findUnique: vi.fn().mockImplementation(async () => state.organization) },
    team: { findFirst: vi.fn().mockImplementation(async () => state.team) },
    teamMember: { findFirst: vi.fn().mockImplementation(async () => state.teamMember) },
    task: { findFirst: vi.fn().mockImplementation(async () => state.task) },
    subtask: { findFirst: vi.fn().mockImplementation(async () => state.subtask) },
    attachment: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
        if (state.createError !== null) throw state.createError;
        return {
          ...makeAttachment({
            id: 'att_new',
            organizationId: data.organizationId as string,
            teamId: data.teamId as string,
            taskId: (data.taskId as string | null | undefined) ?? null,
            subtaskId: (data.subtaskId as string | null | undefined) ?? null,
            fileName: data.fileName as string,
            storageKey: data.storageKey as string,
            mimeType: data.mimeType as string,
            sizeBytes: data.sizeBytes as number,
            uploadedById: data.uploadedById as string,
          }),
        };
      }),
      findFirst: vi.fn().mockImplementation(async () => state.attachment),
      findMany: vi.fn().mockImplementation(async () => state.attachments),
      delete: vi.fn().mockResolvedValue(makeAttachment()),
    },
  };

  const config = {
    get: vi.fn().mockImplementation((key: string) => (key === 'STORAGE_DIR' ? dir : undefined)),
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };

  const service = new AttachmentsService(
    prisma as unknown as PrismaService,
    config as unknown as ConfigService,
    audit as unknown as AuditService,
  );

  return { service, prisma, audit, state, dir };
}

afterAll(async () => {
  await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('AttachmentsService.create', () => {
  it('decodifica base64, sanea el nombre, escribe en disco y audita', async () => {
    const { service, prisma, audit, dir } = await createHarness();

    const attachment = await service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
      fileName: '../evidencia/final?.txt',
      mimeType: 'text/plain',
      contentBase64: Buffer.from('hola').toString('base64'),
    });

    expect(attachment).toMatchObject({
      id: 'att_new',
      organizationId: 'org_1',
      teamId: 'team_1',
      taskId: 'task_1',
      subtaskId: null,
      fileName: '.._evidencia_final_.txt',
      mimeType: 'text/plain',
      sizeBytes: 4,
      uploadedById: 'user_1',
    });
    expect(attachment.storageKey.endsWith('-.._evidencia_final_.txt')).toBe(true);
    expect(attachment.storageKey).not.toContain('/');
    const stored = await readFile(path.join(dir, attachment.storageKey));
    expect(stored.toString()).toBe('hola');

    expect(prisma.attachment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        storageKey: attachment.storageKey,
        fileName: '.._evidencia_final_.txt',
        sizeBytes: 4,
      }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ATTACHMENT_CREATED',
        entityId: 'att_new',
        metadata: expect.objectContaining({ fileName: '.._evidencia_final_.txt', sizeBytes: 4 }),
      }),
    );
  });

  it('adjunto de subtarea cuelga de la subtarea y no de la tarea', async () => {
    const { service } = await createHarness();

    const attachment = await service.create('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
      fileName: 'nota.txt',
      mimeType: 'text/plain',
      contentBase64: Buffer.from('nota').toString('base64'),
    });

    expect(attachment).toMatchObject({ taskId: null, subtaskId: 'sub_1' });
  });

  it('rechaza archivos vacíos o mayores a 5 MB sin escribir nada', async () => {
    const empty = await createHarness();
    await expect(
      empty.service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
        fileName: 'vacio.txt',
        mimeType: 'text/plain',
        contentBase64: '',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await readdir(empty.dir)).toEqual([]);

    const tooBig = await createHarness();
    await expect(
      tooBig.service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
        fileName: 'grande.bin',
        mimeType: 'application/octet-stream',
        contentBase64: Buffer.alloc(5 * 1024 * 1024 + 1, 1).toString('base64'),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(await readdir(tooBig.dir)).toEqual([]);
  });

  it('si la fila no nace en base, borra el archivo recién escrito', async () => {
    const { service, dir } = await createHarness({ createError: new Error('DB caída') });

    await expect(
      service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('hola').toString('base64'),
      }),
    ).rejects.toThrow('DB caída');
    expect(await readdir(dir)).toEqual([]);
  });

  it('aplica aislamiento y pertenencia al equipo', async () => {
    const foreign = await createHarness({ membership: null });
    await expect(
      foreign.service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('hola').toString('base64'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const outsider = await createHarness({ teamMember: null });
    await expect(
      outsider.service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('hola').toString('base64'),
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const noTask = await createHarness({ task: null });
    await expect(
      noTask.service.create('acme', 'dev', 'user_1', 'task_x', undefined, {
        fileName: 'nota.txt',
        mimeType: 'text/plain',
        contentBase64: Buffer.from('hola').toString('base64'),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AttachmentsService.list y download', () => {
  it('lista por tarea o subtarea en orden ascendente', async () => {
    const { service, prisma } = await createHarness();

    const rows = await service.list('acme', 'dev', 'user_1', 'task_1', undefined);
    expect(rows[0]?.createdAt).toBe(NOW.toISOString());
    expect(prisma.attachment.findMany).toHaveBeenCalledWith({
      where: { taskId: 'task_1' },
      orderBy: { createdAt: 'asc' },
    });

    await service.list('acme', 'dev', 'user_1', 'task_1', 'sub_1');
    expect(prisma.attachment.findMany).toHaveBeenLastCalledWith({
      where: { subtaskId: 'sub_1' },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('descarga los bytes del almacén o responde 404 si falta el archivo', async () => {
    const { service, dir } = await createHarness();
    await writeFile(path.join(dir, 'stored-nota.txt'), 'contenido');

    await expect(service.download('acme', 'dev', 'user_1', 'task_1', 'att_1')).resolves.toEqual({
      bytes: Buffer.from('contenido'),
      mimeType: 'text/plain',
      fileName: 'nota.txt',
    });

    const missingFile = await createHarness({
      attachment: makeAttachment({ storageKey: 'no-existe.txt' }),
    });
    await expect(
      missingFile.service.download('acme', 'dev', 'user_1', 'task_1', 'att_1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no descarga si no es miembro del equipo o el adjunto no cuelga de la tarea', async () => {
    const outsider = await createHarness({ teamMember: null });
    await expect(
      outsider.service.download('acme', 'dev', 'user_1', 'task_1', 'att_1'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const foreignAttachment = await createHarness({ attachment: null });
    await expect(
      foreignAttachment.service.download('acme', 'dev', 'user_1', 'task_1', 'att_x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('AttachmentsService.remove y limpieza', () => {
  it('solo quien subió puede borrar; se elimina fila, disco y se audita', async () => {
    const harness = await createHarness();
    await writeFile(path.join(harness.dir, 'stored-nota.txt'), 'contenido');

    await expect(
      harness.service.remove('acme', 'dev', 'user_other', 'task_1', 'att_1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(harness.prisma.attachment.delete).not.toHaveBeenCalled();

    await harness.service.remove('acme', 'dev', 'user_uploader', 'task_1', 'att_1');

    expect(harness.prisma.attachment.delete).toHaveBeenCalledWith({ where: { id: 'att_1' } });
    expect(await readdir(harness.dir)).toEqual([]);
    expect(harness.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ATTACHMENT_DELETED',
        entityId: 'att_1',
        metadata: expect.objectContaining({ fileName: 'nota.txt', taskId: 'task_1' }),
      }),
    );
  });

  it('removeStoredFiles borra las existentes y tolera las ausentes', async () => {
    const { service, dir } = await createHarness();
    await writeFile(path.join(dir, 'uno.txt'), '1');
    await writeFile(path.join(dir, 'dos.txt'), '2');

    await service.removeStoredFiles(['uno.txt', 'dos.txt', 'fantasma.txt']);

    expect(await readdir(dir)).toEqual([]);
    await expect(service.removeStoredFiles([])).resolves.toBeUndefined();
  });
});
