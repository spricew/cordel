import type { MembershipWithUser, Organization, Team } from '@cordel/types';
import { IconChevronRight, IconPlus, IconUsersGroup } from '@tabler/icons-react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ApiResult } from '@/api/client';
import { getOrganization, listOrganizationMembers } from '@/api/organizations';
import { listTeams } from '@/api/teams';
import { useAuth } from '@/auth/AuthProvider';
import { ErrorStateFor } from '@/components/layout/ErrorStateFor';
import { Screen } from '@/components/layout/Screen';
import {
  AppText,
  Avatar,
  Button,
  Card,
  Chip,
  LoadingView,
  SectionHeader,
  StateView,
} from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import { combine } from '@/lib/combine';
import { orgRoleCan, ROLE_LABELS } from '@/lib/presentation';
import { colors, spacing } from '@/theme/tokens';

interface OrganizationDetail {
  organization: Organization;
  teams: Team[];
  members: MembershipWithUser[];
}

function TeamRow({ orgSlug, team }: { orgSlug: string; team: Team }) {
  return (
    <Card
      accessibilityLabel={`Abrir equipo ${team.name}`}
      onPress={() =>
        router.push({
          pathname: '/organizations/[orgSlug]/teams/[teamSlug]',
          params: { orgSlug, teamSlug: team.slug },
        })
      }
    >
      <View style={styles.row}>
        <Avatar name={team.name} seed={team.slug} size={40} shape="rounded" />
        <View style={styles.rowBody}>
          <AppText variant="labelLg" numberOfLines={1}>
            {team.name}
          </AppText>
          <AppText variant="bodySm" color={colors.muted} numberOfLines={2}>
            {team.description ?? 'Sin descripción'}
          </AppText>
        </View>
        <IconChevronRight size={20} color={colors.outline} strokeWidth={1.6} />
      </View>
    </Card>
  );
}

export default function OrganizationScreen() {
  const { orgSlug } = useLocalSearchParams<{ orgSlug: string }>();
  const { user } = useAuth();

  const loader = useCallback(async (): Promise<ApiResult<OrganizationDetail>> => {
    const result = await combine([
      getOrganization(orgSlug),
      listTeams(orgSlug),
      listOrganizationMembers(orgSlug),
    ] as const);
    if (!result.ok) return result;
    const [organization, teams, members] = result.data;
    return { ok: true, data: { organization, teams, members } };
  }, [orgSlug]);

  const { state, refreshing, refresh } = useApiResource(loader);

  const detail = state.status === 'ready' ? state.data : null;
  const myRole = detail?.members.find((member) => member.userId === user?.id)?.role ?? 'MEMBER';
  const canCreateTeam = orgRoleCan(myRole, 'team:create');

  return (
    <>
      <Stack.Screen options={{ title: detail?.organization.name ?? '' }} />
      <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorStateFor error={state.error} onRetry={() => void refresh()} />
        ) : null}

        {detail !== null ? (
          <>
            <View style={styles.hero}>
              <Avatar
                name={detail.organization.name}
                seed={detail.organization.slug}
                size={56}
                shape="rounded"
              />
              <View style={styles.heroText}>
                <AppText variant="headlineMd">{detail.organization.name}</AppText>
                <AppText variant="dataSm" color={colors.textSubtle}>
                  /{detail.organization.slug}
                </AppText>
              </View>
            </View>

            <View style={styles.stats}>
              <Chip label={ROLE_LABELS[myRole]} tone={myRole === 'MEMBER' ? 'neutral' : 'active'} />
              <AppText variant="dataSm" color={colors.textSubtle}>
                {detail.teams.length} equipos · {detail.members.length} miembros
              </AppText>
            </View>

            {canCreateTeam ? (
              <Button
                label="Crear equipo"
                icon={IconPlus}
                onPress={() =>
                  router.push({ pathname: '/organizations/[orgSlug]/teams/new', params: { orgSlug } })
                }
              />
            ) : null}

            <View style={styles.section}>
              <SectionHeader title="Equipos" trailing={`${detail.teams.length}`} />
              {detail.teams.length === 0 ? (
                <StateView
                  icon={IconUsersGroup}
                  title="Todavía no hay equipos"
                  description={
                    canCreateTeam
                      ? 'Crea el primero para empezar a repartir tareas.'
                      : 'Cuando un administrador cree equipos aparecerán aquí.'
                  }
                />
              ) : (
                detail.teams.map((team) => <TeamRow key={team.id} orgSlug={orgSlug} team={team} />)
              )}
            </View>

            <View style={styles.section}>
              <SectionHeader title="Miembros" trailing={`${detail.members.length}`} />
              <Card style={styles.members}>
                {detail.members.map((member, index) => (
                  <View
                    key={member.userId}
                    style={[styles.memberRow, index > 0 && styles.memberDivider]}
                  >
                    <Avatar name={member.user.name} seed={member.userId} size={34} />
                    <View style={styles.rowBody}>
                      <AppText variant="labelMd" numberOfLines={1}>
                        {member.user.name}
                        {member.userId === user?.id ? ' (tú)' : ''}
                      </AppText>
                      <AppText variant="dataSm" color={colors.textSubtle} numberOfLines={1}>
                        {member.user.email}
                      </AppText>
                    </View>
                    <AppText variant="labelSm" color={colors.clay}>
                      {ROLE_LABELS[member.role]}
                    </AppText>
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
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  members: {
    paddingVertical: 4,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  memberDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
});
