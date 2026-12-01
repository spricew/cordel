import type { Task, TeamMemberWithUser } from '@cordel/types';
import { IconCalendarDue, IconChevronRight, IconFlag, IconUser } from '@tabler/icons-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Chip } from '@/components/ui';
import {
  formatDueDate,
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  STATUS_TONES,
  TASK_STATUS_LABELS,
} from '@/lib/presentation';
import { colors } from '@/theme/tokens';

export interface TaskRowProps {
  task: Task;
  members: TeamMemberWithUser[];
  currentUserId: string | undefined;
  onPress: () => void;
}

export function TaskRow({ task, members, currentUserId, onPress }: TaskRowProps) {
  const assignee = members.find((member) => member.userId === task.assigneeId);
  const assigneeLabel =
    task.assigneeId === null
      ? 'Sin responsable'
      : task.assigneeId === currentUserId
        ? 'Tú'
        : (assignee?.user.name ?? 'Responsable');
  const isDone = task.status === 'DONE';

  return (
    <Card accessibilityLabel={`Abrir tarea ${task.title}`} onPress={onPress}>
      <View style={styles.top}>
        <View style={styles.body}>
          <AppText
            variant="labelLg"
            numberOfLines={2}
            color={isDone ? colors.textSubtle : colors.onSurface}
            style={isDone ? styles.done : undefined}
          >
            {task.title}
          </AppText>
          <Chip label={TASK_STATUS_LABELS[task.status]} tone={STATUS_TONES[task.status]} dot />
        </View>
        <IconChevronRight size={20} color={colors.outline} strokeWidth={1.6} />
      </View>

      <View style={styles.meta}>
        <View style={styles.metaItem}>
          <IconFlag size={14} color={PRIORITY_COLORS[task.priority]} strokeWidth={1.8} />
          <AppText variant="dataSm" color={PRIORITY_COLORS[task.priority]}>
            {PRIORITY_LABELS[task.priority]}
          </AppText>
        </View>
        <View style={styles.metaItem}>
          <IconCalendarDue size={14} color={colors.textSubtle} strokeWidth={1.8} />
          <AppText variant="dataSm" color={colors.textSubtle}>
            {formatDueDate(task.dueDate)}
          </AppText>
        </View>
        <View style={styles.metaItem}>
          <IconUser size={14} color={colors.textSubtle} strokeWidth={1.8} />
          <AppText variant="dataSm" color={colors.textSubtle} numberOfLines={1}>
            {assigneeLabel}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  body: {
    flex: 1,
    gap: 8,
  },
  done: {
    textDecorationLine: 'line-through',
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '100%',
  },
});
