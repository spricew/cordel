import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { createOrganization } from '@/api/organizations';
import { Screen } from '@/components/layout/Screen';
import { AppText, Button, FormMessage, TextField } from '@/components/ui';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  normalizeSlugInput,
  SLUG_MAX_LENGTH,
  SLUG_PATTERN,
  toSlug,
} from '@/lib/presentation';
import { colors, spacing } from '@/theme/tokens';

interface FieldErrors {
  name?: string;
  slug?: string;
}

export default function NewOrganizationScreen() {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleNameChange(value: string) {
    setName(value);
    // ADR 003: el slug lo decide la persona. Solo se sugiere mientras
    // no lo haya tocado.
    if (!slugEdited) setSlug(toSlug(value));
  }

  async function handleSubmit() {
    const trimmedName = name.trim();
    const finalSlug = slug.replace(/^-+|-+$/g, '');
    const errors: FieldErrors = {};
    if (trimmedName.length < NAME_MIN_LENGTH) {
      errors.name = `El nombre necesita al menos ${NAME_MIN_LENGTH} caracteres.`;
    }
    if (!SLUG_PATTERN.test(finalSlug)) {
      errors.slug = 'Usa minúsculas, números y guiones intermedios.';
    }
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    const result = await createOrganization({ name: trimmedName, slug: finalSlug });
    setSubmitting(false);

    if (result.ok) {
      router.dismiss();
      router.push({ pathname: '/organizations/[orgSlug]', params: { orgSlug: result.data.slug } });
      return;
    }

    if (result.error.reason === 'conflict') {
      setFieldErrors({ slug: 'Ese identificador ya está en uso. Prueba otro.' });
    } else {
      setFormError(result.error.message);
    }
  }

  return (
    <Screen keyboard>
      <AppText variant="bodyLg" color={colors.muted}>
        Una organización agrupa a tus equipos, miembros y tareas. Serás su propietario.
      </AppText>

      {formError !== null ? <FormMessage message={formError} /> : null}

      <View style={styles.form}>
        <TextField
          label="Nombre"
          value={name}
          onChangeText={handleNameChange}
          placeholder="Ej. Estudio Norte"
          maxLength={NAME_MAX_LENGTH}
          autoFocus
          error={fieldErrors.name}
        />
        <TextField
          label="Identificador"
          value={slug}
          onChangeText={(value) => {
            setSlugEdited(true);
            setSlug(normalizeSlugInput(value));
          }}
          placeholder="estudio-norte"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={SLUG_MAX_LENGTH}
          hint="Aparece en las direcciones de la organización. No se puede cambiar después."
          error={fieldErrors.slug}
        />
      </View>

      <Button
        label="Crear organización"
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void handleSubmit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.md + 2,
  },
});
