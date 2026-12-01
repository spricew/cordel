import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { createTask } from '@/api/tasks';
import { listTeamMembers } from '@/api/teams';
import { useAuth } from '@/auth/AuthProvider';
import { ErrorStateFor } from '@/components/layout/ErrorStateFor';
import { Screen } from '@/components/layout/Screen';
import { TaskForm, type TaskFormSubmit } from '@/components/TaskForm';
import { LoadingView } from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';

export default function NewTaskScreen() {
  const { orgSlug, teamSlug } = useLocalSearchParams<{ orgSlug: string; teamSlug: string }>();
  const { user } = useAuth();
  const members = useApiResource(() => listTeamMembers(orgSlug, teamSlug));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(values: TaskFormSubmit) {
    setSubmitting(true);
    setError(null);
    const result = await createTask(orgSlug, teamSlug, {
      title: values.title,
      priority: values.priority,
      status: values.status,
      ...(values.description !== '' ? { description: values.description } : {}),
      ...(values.assigneeId !== null ? { assigneeId: values.assigneeId } : {}),
      ...(values.dueDate !== null ? { dueDate: values.dueDate } : {}),
    });
    setSubmitting(false);

    if (result.ok) {
      router.back();
      return;
    }
    setError(result.error.message);
  }

  return (
    <Screen keyboard>
      {members.state.status === 'loading' ? <LoadingView /> : null}
      {members.state.status === 'error' ? (
        <ErrorStateFor error={members.state.error} onRetry={() => void members.refresh()} />
      ) : null}
      {members.state.status === 'ready' ? (
        <TaskForm
          initialValues={{
            title: '',
            description: '',
            priority: 'MEDIUM',
            status: 'PENDING',
            assigneeId: null,
            dueDate: '',
          }}
          members={members.state.data}
          currentUserId={user?.id}
          submitLabel="Crear tarea"
          submitting={submitting}
          error={error}
          onSubmit={(values) => void handleSubmit(values)}
        />
      ) : null}
    </Screen>
  );
}
