import type { EffectivePermissions, Subtask, Task, TaskStatus, TeamMemberWithUser } from '@cordel/types';
import { IconCalendarDue, IconFlag, IconPencil, IconTrash, IconUser } from '@tabler/icons-react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ApiResult } from '@/api/client';
import { deleteTask, getTask, listSubtasks, updateTask } from '@/api/tasks';
import { getEffectivePermissions, listTeamMembers } from '@/api/teams';
import { useAuth } from '@/auth/AuthProvider';
import { ErrorStateFor } from '@/components/layout/ErrorStateFor';
import { HeaderAction } from '@/components/layout/HeaderAction';
import { Screen } from '@/components/layout/Screen';
import { SubtaskList } from '@/components/SubtaskList';
import { TaskForm, type TaskFormSubmit } from '@/components/TaskForm';
import { AppText, Button, Card, Chip, FormMessage, LoadingView, OptionGroup } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { combine } from '@/lib/combine';
import { confirmDestructive } from '@/lib/confirm';
import {
  formatDueDate,
  isoToDateInput,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_TONES,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
} from '@/lib/presentation';
import { colors, spacing } from '@/theme/tokens';

interface TaskDetail {
  task: Task;
  members: TeamMemberWithUser[];
  permissions: EffectivePermissions;
  subtasks: Subtask[];
}

const STATUS_CHOICES = TASK_STATUS_OPTIONS.map((value) => ({ value, label: TASK_STATUS_LABELS[value] }));

function MetaLine({ icon: Icon, label, value, color }: {
  icon: typeof IconFlag;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.metaLine}>
      <Icon size={18} color={color ?? colors.textSubtle} strokeWidth={1.7} />
      <AppText variant="labelMd" color={colors.textSubtle} style={styles.metaLabel}>
        {label}
      </AppText>
      <AppText variant="bodyMd" color={color ?? colors.onSurface} style={styles.flex} numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

export default function TaskScreen() {
  const { orgSlug, teamSlug, taskId } = useLocalSearchParams<{
    orgSlug: string;
    teamSlug: string;
    taskId: string;
  }>();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loader = useCallback(async (): Promise<ApiResult<TaskDetail>> => {
    const result = await combine([
      getTask(orgSlug, teamSlug, taskId),
      listTeamMembers(orgSlug, teamSlug),
      getEffectivePermissions(orgSlug, teamSlug),
      listSubtasks(orgSlug, teamSlug, taskId),
    ] as const);
    if (!result.ok) return result;
    const [task, members, permissions, subtasks] = result.data;
    return { ok: true, data: { task, members, permissions, subtasks } };
  }, [orgSlug, teamSlug, taskId]);

  const { state, refreshing, refresh, setData } = useApiResource(loader);
  const detail = state.status === 'ready' ? state.data : null;

  const permissions = detail?.permissions.permissions ?? [];
  const canUpdate = permissions.includes('task:update');
  const canDelete = permissions.includes('task:delete');
  const isAssignee = detail !== null && detail.task.assigneeId === user?.id;
  const canManageSubtasks = permissions.includes('subtask:create') || isAssignee;

  async function changeStatus(status: TaskStatus) {
    if (detail === null || detail.task.status === status) return;
    setError(null);
    const previous = detail.task;
    setData((current) => ({ ...current, task: { ...current.task, status } }));
    const result = await updateTask(orgSlug, teamSlug, taskId, { status });
    if (result.ok) {
      setData((current) => ({ ...current, task: result.data }));
    } else {
      setData((current) => ({ ...current, task: previous }));
      setError(result.error.message);
    }
  }

  async function saveEdits(values: TaskFormSubmit) {
    setSaving(true);
    setError(null);
    // En el PATCH una cadena vacía borra el campo (UpdateTaskDto).
    const result = await updateTask(orgSlug, teamSlug, taskId, {
      title: values.title,
      description: values.description,
      priority: values.priority,
      assigneeId: values.assigneeId ?? '',
      dueDate: values.dueDate ?? '',
    });
    setSaving(false);
    if (result.ok) {
      setData((current) => ({ ...current, task: result.data }));
      setEditing(false);
    } else {
      setError(result.error.message);
    }
  }

  async function handleDelete() {
    if (detail === null) return;
    const confirmed = await confirmDestructive(
      'Eliminar tarea',
      `“${detail.task.title}” y sus subtareas se eliminarán para todo el equipo.`,
      'Eliminar',
    );
    if (!confirmed) return;

    const result = await deleteTask(orgSlug, teamSlug, taskId);
    if (result.ok) {
      router.back();
    } else {
      setError(result.error.message);
    }
  }

  const assignee = detail?.members.find((member) => member.userId === detail.task.assigneeId);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            canUpdate && !editing ? (
              <HeaderAction icon={IconPencil} label="Editar tarea" onPress={() => setEditing(true)} />
            ) : null,
        }}
      />
      <Screen keyboard={editing} refreshing={refreshing} onRefresh={editing ? undefined : () => void refresh()}>
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorStateFor error={state.error} onRetry={() => void refresh()} />
        ) : null}

        {detail !== null && editing ? (
          <TaskForm
            initialValues={{
              title: detail.task.title,
              description: detail.task.description ?? '',
              priority: detail.task.priority,
              status: detail.task.status,
              assigneeId: detail.task.assigneeId,
              dueDate: isoToDateInput(detail.task.dueDate),
            }}
            members={detail.members}
            currentUserId={user?.id}
            submitLabel="Guardar"
            submitting={saving}
            error={error}
            showStatus={false}
            onSubmit={(values) => void saveEdits(values)}
            onCancel={() => {
              setEditing(false);
              setError(null);
            }}
          />
        ) : null}

        {detail !== null && !editing ? (
          <>
            <View style={styles.heading}>
              <Chip
                label={TASK_STATUS_LABELS[detail.task.status]}
                tone={STATUS_TONES[detail.task.status]}
                dot
              />
              <AppText variant="headlineMd">{detail.task.title}</AppText>
              {detail.task.description !== null && detail.task.description !== '' ? (
                <AppText variant="bodyLg" color={colors.onSurfaceVariant}>
                  {detail.task.description}
                </AppText>
              ) : null}
            </View>

            {error !== null ? <FormMessage message={error} /> : null}

            <Card style={styles.meta}>
              <MetaLine
                icon={IconFlag}
                label="Prioridad"
                value={PRIORITY_LABELS[detail.task.priority]}
                color={PRIORITY_COLORS[detail.task.priority]}
              />
              <MetaLine icon={IconCalendarDue} label="Fecha límite" value={formatDueDate(detail.task.dueDate)} />
              <MetaLine
                icon={IconUser}
                label="Responsable"
                value={
                  detail.task.assigneeId === null
                    ? 'Sin responsable'
                    : `${assignee?.user.name ?? 'Responsable'}${isAssignee ? ' (tú)' : ''}`
                }
              />
            </Card>

            {canUpdate ? (
              <OptionGroup
                label="Cambiar estado"
                options={STATUS_CHOICES}
                value={detail.task.status}
                onChange={(status) => void changeStatus(status)}
                scrollable
              />
            ) : null}

            <SubtaskList
              orgSlug={orgSlug}
              teamSlug={teamSlug}
              taskId={taskId}
              subtasks={detail.subtasks}
              canManage={canManageSubtasks}
              onChange={(subtasks) => setData((current) => ({ ...current, subtasks }))}
            />

            {canDelete ? (
              <Button
                label="Eliminar tarea"
                icon={IconTrash}
                variant="danger"
                onPress={() => void handleDelete()}
              />
            ) : null}
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    gap: spacing.sm,
  },
  meta: {
    gap: 12,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaLabel: {
    width: 96,
  },
  flex: {
    flex: 1,
  },
});
