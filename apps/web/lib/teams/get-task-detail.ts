import type { Attachment, Comment, Subtask, SubtaskDependency, Task } from '@cordel/types';

import {
  isAttachmentList,
  isCommentList,
  isSubtaskDependencyList,
  isSubtaskList,
  isTask,
} from '@/lib/api-guards';
import { fetchTyped, type FetchJsonResult } from '@/lib/api-json';

import { getTeamDetail, type TeamDetailData } from './get-team-detail';

export interface TaskDetailData {
  context: TeamDetailData;
  task: Task;
  subtasks: Subtask[] | null;
  comments: Comment[] | null;
  attachments: Attachment[] | null;
  dependencies: SubtaskDependency[] | null;
}

export type GetTaskDetailResult =
  | { readonly ok: true; readonly data: TaskDetailData }
  | {
      readonly ok: false;
      readonly reason:
        'unauthorized' | 'not-found' | 'forbidden' | 'unavailable' | 'invalid-response';
    };

function failureReason(
  result: FetchJsonResult<unknown>,
): Exclude<GetTaskDetailResult, { ok: true }>['reason'] {
  if (result.ok) return 'unavailable';
  if (result.reason === 'unauthorized') return 'unauthorized';
  if (result.reason === 'not-found') return 'not-found';
  if (result.reason === 'forbidden') return 'forbidden';
  if (result.reason === 'invalid-response') return 'invalid-response';
  return 'unavailable';
}

/**
 * Carga todo lo que vive en el detalle de una tarea: la tarea, sus
 * subtareas, comentarios, adjuntos y dependencias. El equipo y los
 * permisos se reutilizan de getTeamDetail (cacheado); si el usuario no
 * pertenece al equipo, el detalle responde 403 igual que la API.
 */
export const getTaskDetail = async (
  orgSlug: string,
  teamSlug: string,
  taskId: string,
  currentUserId: string,
): Promise<GetTaskDetailResult> => {
  const teamResult = await getTeamDetail(orgSlug, teamSlug, currentUserId);

  if (!teamResult.ok) {
    return teamResult;
  }

  if (teamResult.data.tasksAccess !== 'member') {
    return { ok: false, reason: 'forbidden' };
  }

  const context = teamResult.data;
  const encodedOrg = encodeURIComponent(orgSlug);
  const encodedTeam = encodeURIComponent(teamSlug);
  const encodedTask = encodeURIComponent(taskId);
  const taskPath = `/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}/tasks/${encodedTask}`;

  const taskResult = await fetchTyped(taskPath, isTask);

  if (!taskResult.ok) {
    return { ok: false, reason: failureReason(taskResult) };
  }

  // Las subtareas ya vienen del workspace del equipo; se reutilizan
  // cuando existen y, si no, se piden para esta tarea.
  let subtasks: Subtask[] | null =
    context.subtasks === null
      ? null
      : context.subtasks.filter((subtask) => subtask.taskId === taskResult.data.id);

  const needsSubtaskFetch = subtasks === null;

  const [subtasksResult, commentsResult, attachmentsResult] = await Promise.all([
    needsSubtaskFetch
      ? fetchTyped(`${taskPath}/subtasks`, isSubtaskList)
      : Promise.resolve(null),
    fetchTyped(`${taskPath}/comments`, isCommentList),
    fetchTyped(`${taskPath}/attachments`, isAttachmentList),
  ]);

  if (subtasksResult !== null) {
    if (!subtasksResult.ok) {
      const reason = failureReason(subtasksResult);
      if (reason === 'unauthorized' || reason === 'not-found' || reason === 'forbidden') {
        return { ok: false, reason };
      }
    } else {
      subtasks = subtasksResult.data;
    }
  }

  const comments = commentsResult.ok ? commentsResult.data : null;
  const attachments = attachmentsResult.ok ? attachmentsResult.data : null;

  for (const result of [commentsResult, attachmentsResult]) {
    if (!result.ok) {
      const reason = failureReason(result);
      if (reason === 'unauthorized' || reason === 'not-found' || reason === 'forbidden') {
        return { ok: false, reason };
      }
    }
  }

  let dependencies: SubtaskDependency[] | null = null;

  if (subtasks !== null && subtasks.length > 0) {
    const results = await Promise.all(
      subtasks.map((subtask) =>
        fetchTyped(
          `${taskPath}/subtasks/${encodeURIComponent(subtask.id)}/dependencies`,
          isSubtaskDependencyList,
        ),
      ),
    );

    const failure = results.find((result) => !result.ok);
    if (failure === undefined) {
      dependencies = results.flatMap((result) => (result.ok ? result.data : []));
    } else {
      const reason = failureReason(failure);
      if (reason === 'unauthorized' || reason === 'not-found' || reason === 'forbidden') {
        return { ok: false, reason };
      }
    }
  } else {
    dependencies = [];
  }

  return {
    ok: true,
    data: {
      context,
      task: taskResult.data,
      subtasks,
      comments,
      attachments,
      dependencies,
    },
  };
};
