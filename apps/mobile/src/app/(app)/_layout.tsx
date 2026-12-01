import { Redirect, Stack } from 'expo-router';

import { useAuth } from '@/auth/AuthProvider';
import { stackScreenOptions } from '@/theme/navigation';

export default function AppLayout() {
  const { status } = useAuth();

  if (status === 'signed-out') return <Redirect href="/login" />;

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="organizations/index" options={{ title: 'Organizaciones' }} />
      <Stack.Screen
        name="organizations/new"
        options={{ title: 'Nueva organización', presentation: 'modal' }}
      />
      <Stack.Screen
        name="invitations/accept"
        options={{ title: 'Unirme con invitación', presentation: 'modal' }}
      />
      <Stack.Screen name="organizations/[orgSlug]/index" options={{ title: '' }} />
      <Stack.Screen
        name="organizations/[orgSlug]/teams/new"
        options={{ title: 'Nuevo equipo', presentation: 'modal' }}
      />
      <Stack.Screen name="organizations/[orgSlug]/teams/[teamSlug]/index" options={{ title: '' }} />
      <Stack.Screen
        name="organizations/[orgSlug]/teams/[teamSlug]/tasks/new"
        options={{ title: 'Nueva tarea', presentation: 'modal' }}
      />
      <Stack.Screen
        name="organizations/[orgSlug]/teams/[teamSlug]/tasks/[taskId]"
        options={{ title: 'Tarea' }}
      />
    </Stack>
  );
}
