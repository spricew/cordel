import type { Notification } from '@cordel/types';
import { describe, expect, it } from 'vitest';

import {
  isAttachment,
  isComment,
  isNotification,
  isTask,
  isTaskList,
  isUnreadCount,
} from './api-guards';

const validTask = {
  id: 'task1',
  organizationId: 'org1',
  teamId: 'team1',
  title: 'Preparar entrega',
  description: null,
  status: 'PENDING',
  priority: 'MEDIUM',
  assigneeId: null,
  dueDate: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const validComment = {
  id: 'comment1',
  organizationId: 'org1',
  teamId: 'team1',
  taskId: 'task1',
  subtaskId: null,
  authorId: 'user1',
  body: 'Listo para revisión',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const validAttachment = {
  id: 'attachment1',
  organizationId: 'org1',
  teamId: 'team1',
  taskId: 'task1',
  subtaskId: null,
  fileName: 'contrato.pdf',
  storageKey: 'org1/team1/archivo.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  uploadedById: 'user1',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const validNotification: Notification = {
  id: 'notification1',
  organizationId: 'org1',
  teamId: 'team1',
  userId: 'user1',
  type: 'TASK_ASSIGNED',
  title: 'Tarea asignada',
  body: 'Te asignaron una tarea',
  taskId: 'task1',
  subtaskId: null,
  readAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('api-guards', () => {
  it('acepta tareas válidas y rechaza formas o enums inválidos', () => {
    expect(isTask(validTask)).toBe(true);
    expect(isTask({ ...validTask, status: 'BLOCKED' })).toBe(true);
    expect(isTask({ ...validTask, status: 'CANCELLED' })).toBe(false);
    expect(isTask({ ...validTask, priority: 'CRITICAL' })).toBe(false);
    expect(isTask({ ...validTask, assigneeId: 12 })).toBe(false);
    expect(isTask({ ...validTask, description: undefined })).toBe(false);
    expect(isTask(null)).toBe(false);

    expect(isTaskList([validTask, { ...validTask, id: 'task2' }])).toBe(true);
    expect(isTaskList([validTask, null])).toBe(false);
    expect(isTaskList(validTask)).toBe(false);
  });

  it('valida comentarios y adjuntos', () => {
    expect(isComment(validComment)).toBe(true);
    expect(isComment({ ...validComment, subtaskId: 'subtask1', taskId: null })).toBe(true);
    expect(isComment({ ...validComment, body: 42 })).toBe(false);
    expect(isComment({ ...validComment, authorId: null })).toBe(false);

    expect(isAttachment(validAttachment)).toBe(true);
    expect(isAttachment({ ...validAttachment, sizeBytes: '1024' })).toBe(false);
    expect(isAttachment({ ...validAttachment, storageKey: null })).toBe(false);
  });

  it('valida notificaciones y contadores enteros', () => {
    expect(isNotification(validNotification)).toBe(true);
    expect(isNotification({ ...validNotification, type: 'SUBTASK_UNBLOCKED' })).toBe(true);
    expect(isNotification({ ...validNotification, type: 'UNKNOWN' })).toBe(false);
    expect(isNotification({ ...validNotification, readAt: 123 })).toBe(false);
    expect(isNotification({ ...validNotification, teamId: undefined })).toBe(false);

    expect(isUnreadCount({ count: 0 })).toBe(true);
    expect(isUnreadCount({ count: 7 })).toBe(true);
    expect(isUnreadCount({ count: 1.5 })).toBe(false);
    expect(isUnreadCount({ count: '3' })).toBe(false);
    expect(isUnreadCount({})).toBe(false);
    expect(isUnreadCount(null)).toBe(false);
  });
});
