import { FormMessage } from '@/components/ui';

const TIME = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function offlineMessage(lastSyncedAt: number | null): string {
  return lastSyncedAt === null
    ? 'Sin conexión. Mostrando los últimos datos guardados.'
    : `Sin conexión. Mostrando datos guardados el ${TIME.format(new Date(lastSyncedAt))}.`;
}

/* Aviso de modo offline: los datos se pueden leer, pero los cambios
 * necesitan conexión con la API. */
export function OfflineBanner({
  visible,
  lastSyncedAt,
}: {
  visible: boolean;
  lastSyncedAt: number | null;
}) {
  if (!visible) return null;
  return <FormMessage tone="info" message={offlineMessage(lastSyncedAt)} />;
}
