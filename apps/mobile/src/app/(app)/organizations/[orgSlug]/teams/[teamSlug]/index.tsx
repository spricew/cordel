import type { TaskStatus } from '@cordel/types';
import { IconChecklist, IconLock, IconPlus } from '@tabler/icons-react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { MemberLine } from '@/components/MemberLine';
import { TaskRow } from '@/components/TaskRow';
import { ErrorStateFor } from '@/components/layout/ErrorStateFor';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { Screen } from '@/components/layout/Screen';
import {
  AppText,
  Button,
  Card,
  Chip,
  LoadingView,
  OptionGroup,
  SectionHeader,
  StateView,
  type Option,
} from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { ROLE_LABELS } from '@/lib/presentation';
import { cachePolicies, loadTeamDetail } from '@/repositories/workspace-repository';
import { colors, spacing } from '@/theme/tokens';

type StatusFilter = 'all' | 'mine' | TaskStatus;

const FILTERS: readonly Option<StatusFilter>[] = [
  { value: 'all', label: 'Todas' },
  { value: 'mine', label: 'Mías' },
  { value: 'PENDING', label: 'Pendientes' },
  { value: 'IN_PROGRESS', label: 'En curso' },
  { value: 'BLOCKED', label: 'Bloqueadas' },
  { value: 'DONE', label: 'Completadas' },
];

export default function TeamScreen() {
  const { orgSlug, teamSlug } = useLocalSearchParams<{ orgSlug: string; teamSlug: string }>();
  const { user } = useAuth();
  const [filter, setFilter] = useState<StatusFilter>('all');

  const loader = useCallback(() => loadTeamDetail(orgSlug, teamSlug), [orgSlug, teamSlug]);
  const { state, refreshing, refresh, offline, lastSyncedAt } = useApiResource(
    loader,
    cachePolicies.team(orgSlug, teamSlug),
  );
  const detail = state.status === 'ready' ? state.data : null;

  const visibleTasks = useMemo(() => {
    const tasks = detail?.tasks ?? [];
    if (filter === 'all') return tasks;
    if (filter === 'mine') return tasks.filter((task) => task.assigneeId === user?.id);
    return tasks.filter((task) => task.status === filter);
  }, [detail, filter, user]);

  const canCreateTask = detail?.permissions.permissions.includes('task:create') ?? false;
  const role = detail?.permissions.effectiveRole;

  function openTask(taskId: string) {
    router.push({
      pathname: '/organizations/[orgSlug]/teams/[teamSlug]/tasks/[taskId]',
      params: { orgSlug, teamSlug, taskId },
    });
  }

  return (
    <>
      <Stack.Screen options={{ title: detail?.team.name ?? '' }} />
      <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
        <OfflineBanner visible={offline} lastSyncedAt={lastSyncedAt} />
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorStateFor error={state.error} onRetry={() => void refresh()} />
        ) : null}

        {detail !== null ? (
          <>
            <View style={styles.heading}>
              <AppText variant="headlineMd">{detail.team.name}</AppText>
              {detail.team.description !== null ? (
                <AppText variant="bodyMd" color={colors.muted}>
                  {detail.team.description}
                </AppText>
              ) : null}
              <View style={styles.badges}>
                {role !== undefined ? (
                  <Chip label={`Tu rol: ${ROLE_LABELS[role]}`} tone={role === 'MEMBER' ? 'neutral' : 'active'} />
                ) : null}
                <AppText variant="dataSm" color={colors.textSubtle}>
                  {detail.members.length} miembros
                </AppText>
              </View>
            </View>

            {detail.tasks === null ? (
              <StateView
                icon={IconLock}
                title="No perteneces a este equipo"
                description="Las tareas de cada equipo solo las ven sus integrantes. Pide a un administrador que te agregue."
              />
            ) : (
              <View style={styles.section}>
                <View style={styles.sectionTitle}>
                  <AppText variant="headlineSm">Tareas</AppText>
                  {canCreateTask ? (
                    <Button
                      label="Nueva tarea"
                      icon={IconPlus}
                      onPress={() =>
                        router.push({
                          pathname: '/organizations/[orgSlug]/teams/[teamSlug]/tasks/new',
                          params: { orgSlug, teamSlug },
                        })
                      }
                    />
                  ) : null}
                </View>

                <OptionGroup options={FILTERS} value={filter} onChange={setFilter} scrollable />

                {visibleTasks.length === 0 ? (
                  <StateView
                    icon={IconChecklist}
                    title={detail.tasks.length === 0 ? 'Sin tareas todavía' : 'Nada por aquí'}
                    description={
                      detail.tasks.length === 0
                        ? 'Cuando el equipo cree tareas aparecerán en esta lista.'
                        : 'Ninguna tarea coincide con este filtro.'
                    }
                  />
                ) : (
                  visibleTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      members={detail.members}
                      currentUserId={user?.id}
                      onPress={() => openTask(task.id)}
                    />
                  ))
                )}
              </View>
            )}

            <View style={styles.section}>
              <SectionHeader title="Integrantes" trailing={`${detail.members.length}`} />
              <Card style={styles.members}>
                {detail.members.map((member, index) => (
                  <View key={member.userId} style={[styles.memberRow, index > 0 && styles.divider]}>
                    <MemberLine user={member.user} trailing={ROLE_LABELS[member.role]} />
                  </View>
                ))}
              </Card>
            </View>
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
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  members: {
    paddingVertical: 4,
  },
  memberRow: {
    paddingVertical: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});
