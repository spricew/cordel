import { IconAlertTriangle, IconLock, IconSearchOff, IconWifiOff } from '@tabler/icons-react-native';

import type { ApiError } from '@/api/client';
import { StateView } from '@/components/ui';

/* Traduce un ApiError a un estado de pantalla con salida clara. */
export function ErrorStateFor({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  if (error.reason === 'not-found') {
    return (
      <StateView
        icon={IconSearchOff}
        title="No encontrado"
        description="No existe o no tienes acceso a este espacio."
      />
    );
  }

  if (error.reason === 'forbidden') {
    return <StateView icon={IconLock} title="Sin acceso" description={error.message} />;
  }

  if (error.reason === 'unavailable') {
    return (
      <StateView
        icon={IconWifiOff}
        title="Sin conexión con Cordel"
        description={error.message}
        actionLabel="Reintentar"
        onAction={onRetry}
      />
    );
  }

  return (
    <StateView
      icon={IconAlertTriangle}
      title="No pudimos cargar esto"
      description={error.message}
      actionLabel="Reintentar"
      onAction={onRetry}
    />
  );
}
