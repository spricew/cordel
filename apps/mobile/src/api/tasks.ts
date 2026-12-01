import type { Priority, Subtask, Task, TaskStatus } from '@cordel/types';

import { request, type ApiResult } from './client';
import { isSubtask, isSubtaskList, isTask, isTaskList } from './guards';
import { teamPath } from './teams';

export interface CreateTaskInput {
  title: string;
  description?: string;
  assigneeId?: string;
  dueDate?: string;
  priority?: Priority;
  status?: TaskStatus;
}

/* En el PATCH una cadena vacía borra el campo (ver UpdateTaskDto). */
export interface UpdateTaskInput {
  title?: string;
  description?: string;
  assigneeId?: string;
  dueDate?: string;
  priority?: Priority;
  status?: TaskStatus;
}

export interface CreateSubtaskInput {
  title: string;
  priority?: Priority;
}

export interface UpdateSubtaskInput {
  title?: string;
  status?: TaskStatus;
  priority?: Priority;
  /* Obligatorio al pasar a BLOCKED (SubtasksService.update). */
  blockedReason?: string;
}

const tasksPath = (orgSlug: string, teamSlug: string, taskId?: string): string => {
  const base = `${teamPath(orgSlug, teamSlug)}/tasks`;
  return taskId === undefined ? base : `${base}/${encodeURIComponent(taskId)}`;
};

const subtasksPath = (
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  subtaskId?: string,
): string => {
  const base = `${tasksPath(orgSlug, teamSlug, taskId)}/subtasks`;
  return subtaskId === undefined ? base : `${base}/${encodeURIComponent(subtaskId)}`;
};

export function listTasks(orgSlug: string, teamSlug: string): Promise<ApiResult<Task[]>> {
  return request(tasksPath(orgSlug, teamSlug), { guard: isTaskList });
}

export function getTask(orgSlug: string, teamSlug: string, taskId: string): Promise<ApiResult<Task>> {
  return request(tasksPath(orgSlug, teamSlug, taskId), { guard: isTask });
}

export function createTask(
  orgSlug: string,
  teamSlug: string,
  input: CreateTaskInput,
): Promise<ApiResult<Task>> {
  return request(tasksPath(orgSlug, teamSlug), { method: 'POST', body: input, guard: isTask });
}

export function updateTask(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<ApiResult<Task>> {
  return request(tasksPath(orgSlug, teamSlug, taskId), {
    method: 'PATCH',
    body: input,
    guard: isTask,
  });
}

export function deleteTask(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
): Promise<ApiResult<void>> {
  return request(tasksPath(orgSlug, teamSlug, taskId), { method: 'DELETE' });
}

export function listSubtasks(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
): Promise<ApiResult<Subtask[]>> {
  return request(subtasksPath(orgSlug, teamSlug, taskId), { guard: isSubtaskList });
}

export function createSubtask(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  input: CreateSubtaskInput,
): Promise<ApiResult<Subtask>> {
  return request(subtasksPath(orgSlug, teamSlug, taskId), {
    method: 'POST',
    body: input,
    guard: isSubtask,
  });
}

export function updateSubtask(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  subtaskId: string,
  input: UpdateSubtaskInput,
): Promise<ApiResult<Subtask>> {
  return request(subtasksPath(orgSlug, teamSlug, taskId, subtaskId), {
    method: 'PATCH',
    body: input,
    guard: isSubtask,
  });
}

export function deleteSubtask(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  subtaskId: string,
): Promise<ApiResult<void>> {
  return request(subtasksPath(orgSlug, teamSlug, taskId, subtaskId), { method: 'DELETE' });
}
