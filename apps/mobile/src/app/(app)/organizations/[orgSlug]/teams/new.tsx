import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listOrganizationMembers } from '@/api/organizations';
import { createTeam } from '@/api/teams';
import { useAuth } from '@/auth/AuthProvider';
import { MemberLine } from '@/components/MemberLine';
import { Screen } from '@/components/layout/Screen';
import {
  AppText,
  Button,
  Card,
  FormMessage,
  LoadingView,
  SectionHeader,
  SelectableRow,
  TextField,
} from '@/components/ui';
import { useApiResource } from '@/hooks/useApiResource';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  normalizeSlugInput,
  ROLE_LABELS,
  SLUG_MAX_LENGTH,
  SLUG_PATTERN,
  TEAM_DESCRIPTION_MAX_LENGTH,
  toSlug,
} from '@/lib/presentation';
import { colors, spacing } from '@/theme/tokens';

interface FieldErrors {
  name?: string;
  slug?: string;
}

export default function NewTeamScreen() {
  const { orgSlug } = useLocalSearchParams<{ orgSlug: string }>();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const members = useApiResource(() => listOrganizationMembers(orgSlug));
  // El creador entra como OWNER automáticamente; no se lista.
  const selectable =
    members.state.status === 'ready'
      ? members.state.data.filter((member) => member.userId !== user?.id)
      : [];

  function toggleMember(userId: string) {
    setMemberIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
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
    const trimmedDescription = description.trim();
    const result = await createTeam(orgSlug, {
      name: trimmedName,
      slug: finalSlug,
      ...(trimmedDescription !== '' ? { description: trimmedDescription } : {}),
      ...(memberIds.length > 0 ? { memberIds } : {}),
    });
    setSubmitting(false);

    if (result.ok) {
      router.dismiss();
      router.push({
        pathname: '/organizations/[orgSlug]/teams/[teamSlug]',
        params: { orgSlug, teamSlug: result.data.slug },
      });
      return;
    }

    if (result.error.reason === 'conflict') {
      setFieldErrors({ slug: 'Ya hay un equipo con ese identificador en la organización.' });
    } else {
      setFormError(result.error.message);
    }
  }

  return (
    <Screen keyboard>
      {formError !== null ? <FormMessage message={formError} /> : null}

      <View style={styles.form}>
        <TextField
          label="Nombre del equipo"
          value={name}
          onChangeText={(value) => {
            setName(value);
            if (!slugEdited) setSlug(toSlug(value));
          }}
          placeholder="Ej. Producto"
          maxLength={NAME_MAX_LENGTH}
          error={fieldErrors.name}
        />
        <TextField
          label="Identificador"
          value={slug}
          onChangeText={(value) => {
            setSlugEdited(true);
            setSlug(normalizeSlugInput(value));
          }}
          placeholder="producto"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={SLUG_MAX_LENGTH}
          error={fieldErrors.slug}
        />
        <TextField
          label="Descripción (opcional)"
          value={description}
          onChangeText={setDescription}
          placeholder="¿De qué se encarga este equipo?"
          multiline
          maxLength={TEAM_DESCRIPTION_MAX_LENGTH}
          hint={`${description.length}/${TEAM_DESCRIPTION_MAX_LENGTH}`}
        />
      </View>

      <View style={styles.section}>
        <SectionHeader title="Miembros iniciales" trailing={`${memberIds.length} elegidos`} />
        <AppText variant="bodySm" color={colors.muted}>
          Tú entras como propietario. Puedes sumar a otras personas de la organización.
        </AppText>
        {members.state.status === 'loading' ? <LoadingView /> : null}
        {members.state.status === 'error' ? <FormMessage message={members.state.error.message} /> : null}
        {members.state.status === 'ready' && selectable.length === 0 ? (
          <AppText variant="bodySm" color={colors.textSubtle}>
            No hay más miembros en la organización todavía.
          </AppText>
        ) : null}
        {selectable.length > 0 ? (
          <Card style={styles.picker}>
            {selectable.map((member) => (
              <SelectableRow
                key={member.userId}
                label={member.user.name}
                selected={memberIds.includes(member.userId)}
                onToggle={() => toggleMember(member.userId)}
              >
                <MemberLine user={member.user} trailing={ROLE_LABELS[member.role]} />
              </SelectableRow>
            ))}
          </Card>
        ) : null}
      </View>

      <Button
        label="Crear equipo"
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
  section: {
    gap: spacing.sm,
  },
  picker: {
    padding: 4,
  },
});
