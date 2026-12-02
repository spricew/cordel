import type { OrganizationOverview } from '@cordel/types';
import {
  IconBuildingCommunity,
  IconChevronRight,
  IconLogout,
  IconMail,
  IconPlus,
} from '@tabler/icons-react-native';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { ErrorStateFor } from '@/components/layout/ErrorStateFor';
import { HeaderAction } from '@/components/layout/HeaderAction';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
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
import { ROLE_LABELS } from '@/lib/presentation';
import { cachePolicies, loadOrganizations } from '@/repositories/workspace-repository';
import { colors, spacing } from '@/theme/tokens';

function OrganizationRow({ organization }: { organization: OrganizationOverview }) {
  const teams = `${organization.teamCount} ${organization.teamCount === 1 ? 'equipo' : 'equipos'}`;
  const members = `${organization.memberCount} ${organization.memberCount === 1 ? 'miembro' : 'miembros'}`;

  return (
    <Card
      accessibilityLabel={`Abrir ${organization.name}`}
      onPress={() =>
        router.push({
          pathname: '/organizations/[orgSlug]',
          params: { orgSlug: organization.slug },
        })
      }
    >
      <View style={styles.row}>
        <Avatar name={organization.name} seed={organization.slug} size={44} shape="rounded" />
        <View style={styles.rowBody}>
          <AppText variant="headlineSm" numberOfLines={1}>
            {organization.name}
          </AppText>
          <AppText variant="dataSm" color={colors.textSubtle}>
            {teams} · {members}
          </AppText>
          <Chip
            label={ROLE_LABELS[organization.role]}
            tone={organization.role === 'MEMBER' ? 'neutral' : 'active'}
          />
        </View>
        <IconChevronRight size={20} color={colors.outline} strokeWidth={1.6} />
      </View>
    </Card>
  );
}

export default function OrganizationsScreen() {
  const { user, signOut } = useAuth();
  const { state, refreshing, refresh, offline, lastSyncedAt } = useApiResource(
    loadOrganizations,
    cachePolicies.organizations(),
  );

  const firstName = user?.name.split(' ')[0] ?? '';

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderAction icon={IconLogout} label="Cerrar sesión" onPress={() => void signOut()} />
          ),
        }}
      />
      <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
        <OfflineBanner visible={offline} lastSyncedAt={lastSyncedAt} />

        <View style={styles.heading}>
          <AppText variant="headlineLg">Hola, {firstName}</AppText>
          <AppText variant="bodyLg" color={colors.muted}>
            Elige un espacio de trabajo para ver sus equipos y tareas.
          </AppText>
        </View>

        <View style={styles.actions}>
          <Button
            label="Crear organización"
            icon={IconPlus}
            onPress={() => router.push('/organizations/new')}
            style={styles.flex}
          />
          <Button
            label="Invitación"
            icon={IconMail}
            variant="secondary"
            accessibilityHint="Únete a una organización con el enlace o código de invitación"
            onPress={() => router.push('/invitations/accept')}
          />
        </View>

        {state.status === 'loading' ? <LoadingView /> : null}

        {state.status === 'error' ? (
          <ErrorStateFor error={state.error} onRetry={() => void refresh()} />
        ) : null}

        {state.status === 'ready' && state.data.length === 0 ? (
          <StateView
            icon={IconBuildingCommunity}
            title="Aún no perteneces a ninguna organización"
            description="Crea la tuya o únete con la invitación que te enviaron por correo."
          />
        ) : null}

        {state.status === 'ready' && state.data.length > 0 ? (
          <View style={styles.list}>
            <SectionHeader title="Tus organizaciones" trailing={`${state.data.length}`} />
            {state.data.map((organization) => (
              <OrganizationRow key={organization.id} organization={organization} />
            ))}
          </View>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
});
