import type { Subtask } from '@cordel/types';
import { IconTrash } from '@tabler/icons-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { createSubtask, deleteSubtask, updateSubtask } from '@/api/tasks';
import { AppText, Button, Card, Chip, FormMessage, SectionHeader, SelectableRow, TextField } from '@/components/ui';
import { STATUS_TONES, TASK_STATUS_LABELS, TASK_TITLE_MAX_LENGTH } from '@/lib/presentation';
import { colors, MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

export interface SubtaskListProps {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  subtasks: Subtask[];
  /** Matriz de roles o responsable de la tarea (ADR 002). */
  canManage: boolean;
  onChange: (subtasks: Subtask[]) => void;
}

export function SubtaskList({ orgSlug, teamSlug, taskId, subtasks, canManage, onChange }: SubtaskListProps) {
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ordered = [...subtasks].sort((a, b) => a.position - b.position);
  const doneCount = subtasks.filter((subtask) => subtask.status === 'DONE').length;

  async function handleAdd() {
    const trimmed = title.trim();
    if (trimmed === '') return;
    setAdding(true);
    setError(null);
    const result = await createSubtask(orgSlug, teamSlug, taskId, { title: trimmed });
    setAdding(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setTitle('');
    onChange([...subtasks, result.data]);
  }

  async function handleToggle(subtask: Subtask) {
    setBusyId(subtask.id);
    setError(null);
    const result = await updateSubtask(orgSlug, teamSlug, taskId, subtask.id, {
      status: subtask.status === 'DONE' ? 'PENDING' : 'DONE',
    });
    setBusyId(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onChange(subtasks.map((item) => (item.id === subtask.id ? result.data : item)));
  }

  async function handleDelete(subtask: Subtask) {
    setBusyId(subtask.id);
    setError(null);
    const result = await deleteSubtask(orgSlug, teamSlug, taskId, subtask.id);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    onChange(subtasks.filter((item) => item.id !== subtask.id));
  }

  return (
    <View style={styles.section}>
      <SectionHeader title="Subtareas" trailing={`${doneCount}/${subtasks.length}`} />

      {error !== null ? <FormMessage message={error} /> : null}

      {ordered.length === 0 ? (
        <AppText variant="bodySm" color={colors.textSubtle}>
          {canManage
            ? 'Divide la tarea en pasos pequeños para darle seguimiento.'
            : 'Esta tarea aún no tiene subtareas.'}
        </AppText>
      ) : (
        <Card style={styles.list}>
          {ordered.map((subtask, index) => {
            const done = subtask.status === 'DONE';
            const content = (
              <View style={styles.subtaskBody}>
                <AppText
                  variant="bodyMd"
                  color={done ? colors.textSubtle : colors.onSurface}
                  style={done ? styles.done : undefined}
                >
                  {subtask.title}
                </AppText>
                {subtask.status !== 'PENDING' && subtask.status !== 'DONE' ? (
                  <Chip label={TASK_STATUS_LABELS[subtask.status]} tone={STATUS_TONES[subtask.status]} />
                ) : null}
                {subtask.blockedReason !== null ? (
                  <AppText variant="dataSm" color={colors.chipQueuedText}>
                    Motivo: {subtask.blockedReason}
                  </AppText>
                ) : null}
              </View>
            );

            return (
              <View key={subtask.id} style={[styles.subtaskRow, index > 0 && styles.divider]}>
                <View style={styles.flex}>
                  <SelectableRow
                    label={subtask.title}
                    selected={done}
                    disabled={!canManage || busyId === subtask.id}
                    onToggle={() => void handleToggle(subtask)}
                  >
                    {content}
                  </SelectableRow>
                </View>
                {canManage ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar subtarea ${subtask.title}`}
                    disabled={busyId === subtask.id}
                    onPress={() => void handleDelete(subtask)}
                    style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                  >
                    <IconTrash size={18} color={colors.textSubtle} strokeWidth={1.6} />
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </Card>
      )}

      {canManage ? (
        <View style={styles.addRow}>
          <View style={styles.flex}>
            <TextField
              label="Nueva subtarea"
              value={title}
              onChangeText={setTitle}
              placeholder="Siguiente paso…"
              maxLength={TASK_TITLE_MAX_LENGTH}
              returnKeyType="done"
              onSubmitEditing={() => void handleAdd()}
            />
          </View>
          <Button
            label="Agregar"
            variant="secondary"
            loading={adding}
            disabled={title.trim() === ''}
            onPress={() => void handleAdd()}
            style={styles.addButton}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  list: {
    padding: 4,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  subtaskBody: {
    gap: 4,
    paddingVertical: 8,
  },
  done: {
    textDecorationLine: 'line-through',
  },
  flex: {
    flex: 1,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
  },
  pressed: {
    backgroundColor: colors.hoverMuted,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  addButton: {
    minHeight: 48,
  },
});
