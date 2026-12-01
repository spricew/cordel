import type { Priority, TaskStatus, TeamMemberWithUser } from '@cordel/types';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MemberLine } from '@/components/MemberLine';
import {
  AppText,
  Button,
  Card,
  FormMessage,
  OptionGroup,
  SectionHeader,
  SelectableRow,
  TextField,
} from '@/components/ui';
import {
  dateInputToIso,
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
  TASK_TITLE_MAX_LENGTH,
} from '@/lib/presentation';
import { colors, spacing } from '@/theme/tokens';

export interface TaskFormValues {
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  assigneeId: string | null;
  /** AAAA-MM-DD o cadena vacía. */
  dueDate: string;
}

export interface TaskFormSubmit {
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  assigneeId: string | null;
  /** ISO 8601 o null si no hay fecha límite. */
  dueDate: string | null;
}

export interface TaskFormProps {
  initialValues: TaskFormValues;
  members: TeamMemberWithUser[];
  currentUserId: string | undefined;
  submitLabel: string;
  submitting: boolean;
  error: string | null;
  showStatus?: boolean;
  onSubmit: (values: TaskFormSubmit) => void;
  onCancel?: () => void;
}

const PRIORITY_CHOICES = PRIORITY_OPTIONS.map((value) => ({ value, label: PRIORITY_LABELS[value] }));
const STATUS_CHOICES = TASK_STATUS_OPTIONS.map((value) => ({ value, label: TASK_STATUS_LABELS[value] }));

export function TaskForm({
  initialValues,
  members,
  currentUserId,
  submitLabel,
  submitting,
  error,
  showStatus = true,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [values, setValues] = useState<TaskFormValues>(initialValues);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [dateError, setDateError] = useState<string | undefined>(undefined);

  function update<K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit() {
    const title = values.title.trim();
    const dueDate = values.dueDate.trim();
    const iso = dueDate === '' ? null : dateInputToIso(dueDate);

    setTitleError(title === '' ? 'El título es obligatorio.' : undefined);
    setDateError(dueDate !== '' && iso === null ? 'Usa el formato AAAA-MM-DD.' : undefined);
    if (title === '' || (dueDate !== '' && iso === null)) return;

    onSubmit({
      title,
      description: values.description.trim(),
      priority: values.priority,
      status: values.status,
      assigneeId: values.assigneeId,
      dueDate: iso,
    });
  }

  return (
    <View style={styles.form}>
      {error !== null ? <FormMessage message={error} /> : null}

      <TextField
        label="Título"
        value={values.title}
        onChangeText={(value) => update('title', value)}
        placeholder="¿Qué hay que lograr?"
        maxLength={TASK_TITLE_MAX_LENGTH}
        error={titleError}
      />
      <TextField
        label="Descripción (opcional)"
        value={values.description}
        onChangeText={(value) => update('description', value)}
        placeholder="Contexto, criterios de terminado, enlaces…"
        multiline
      />

      <OptionGroup
        label="Prioridad"
        options={PRIORITY_CHOICES}
        value={values.priority}
        onChange={(value) => update('priority', value)}
      />

      {showStatus ? (
        <OptionGroup
          label="Estado"
          options={STATUS_CHOICES}
          value={values.status}
          onChange={(value) => update('status', value)}
          scrollable
        />
      ) : null}

      <TextField
        label="Fecha límite (opcional)"
        value={values.dueDate}
        onChangeText={(value) => update('dueDate', value)}
        placeholder="AAAA-MM-DD"
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        maxLength={10}
        error={dateError}
      />

      <View style={styles.section}>
        <SectionHeader title="Responsable" />
        <Card style={styles.picker}>
          <SelectableRow
            mode="radio"
            label="Sin responsable"
            selected={values.assigneeId === null}
            onToggle={() => update('assigneeId', null)}
          >
            <AppText variant="labelMd" color={colors.muted}>
              Sin responsable
            </AppText>
          </SelectableRow>
          {members.map((member) => (
            <SelectableRow
              key={member.userId}
              mode="radio"
              label={member.user.name}
              selected={values.assigneeId === member.userId}
              onToggle={() => update('assigneeId', member.userId)}
            >
              <MemberLine
                user={member.user}
                trailing={member.userId === currentUserId ? 'Tú' : undefined}
              />
            </SelectableRow>
          ))}
        </Card>
      </View>

      <View style={styles.actions}>
        {onCancel !== undefined ? (
          <Button label="Cancelar" variant="secondary" size="lg" onPress={onCancel} style={styles.flex} />
        ) : null}
        <Button
          label={submitLabel}
          size="lg"
          loading={submitting}
          onPress={handleSubmit}
          style={styles.flex}
        />
      </View>
    </View>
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
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
});
