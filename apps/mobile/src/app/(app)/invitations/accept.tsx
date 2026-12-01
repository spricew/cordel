import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { acceptInvitation } from '@/api/invitations';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, FormMessage, TextField } from '@/components/ui';
import { config } from '@/config/env';
import { extractInvitationToken } from '@/lib/presentation';
import { colors } from '@/theme/tokens';

/*
 * Acepta una invitación con el token del correo. Se puede abrir desde el
 * enlace profundo cordel://invitations/accept?token=... o pegando el
 * enlace web (<WEB_URL>/invitations?token=...).
 */
export default function AcceptInvitationScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const [value, setValue] = useState(params.token ?? '');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const autoSubmitted = useRef(false);

  async function handleSubmit(raw: string) {
    const token = extractInvitationToken(raw);
    if (token === '') {
      setError('Pega el enlace o el código de tu invitación.');
      return;
    }

    setError(null);
    setSubmitting(true);
    const result = await acceptInvitation(token);
    setSubmitting(false);

    if (result.ok) {
      router.dismiss();
      router.push({
        pathname: '/organizations/[orgSlug]',
        params: { orgSlug: result.data.organization.slug },
      });
      return;
    }

    setError(
      result.error.reason === 'not-found'
        ? 'La invitación no existe, venció o ya fue usada.'
        : result.error.message,
    );
  }

  useEffect(() => {
    if (params.token !== undefined && params.token !== '' && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void handleSubmit(params.token);
    }
    // Solo al abrir desde un enlace profundo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.token]);

  return (
    <Screen keyboard>
      <AppText variant="bodyLg" color={colors.muted}>
        Pega el enlace que recibiste por correo. Debes haber iniciado sesión con la misma
        dirección a la que llegó la invitación.
      </AppText>

      {error !== null ? <FormMessage message={error} /> : null}

      <TextField
        label="Enlace o código"
        value={value}
        onChangeText={setValue}
        placeholder={
          config.webUrl !== null ? `${config.webUrl}/invitations?token=…` : 'Enlace o código de invitación'
        }
        autoCapitalize="none"
        autoCorrect={false}
        multiline
      />

      <Button
        label="Unirme a la organización"
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void handleSubmit(value)}
      />
    </Screen>
  );
}
