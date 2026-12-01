import type { Icon } from '@tabler/icons-react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

import { AppText } from './AppText';
import { Button } from './Button';

export interface StateViewProps {
  icon?: Icon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/* Estado vacío o de error: tono calmado, sin alarmas (calma laboral). */
export function StateView({ icon: IconComponent, title, description, actionLabel, onAction }: StateViewProps) {
  return (
    <View style={styles.container}>
      {IconComponent !== undefined ? (
        <View style={styles.iconWrap}>
          <IconComponent size={26} color={colors.clay} strokeWidth={1.6} />
        </View>
      ) : null}
      <AppText variant="headlineSm" style={styles.center}>
        {title}
      </AppText>
      {description !== undefined ? (
        <AppText variant="bodyMd" color={colors.muted} style={styles.center}>
          {description}
        </AppText>
      ) : null}
      {actionLabel !== undefined && onAction !== undefined ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" style={styles.action} />
      ) : null}
    </View>
  );
}

export function LoadingView({ label = 'Cargando…' }: { label?: string }) {
  return (
    <View style={styles.container} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.action} />
      <AppText variant="bodySm" color={colors.textSubtle}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 56,
    marginBottom: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceContainerLow,
  },
  center: {
    textAlign: 'center',
  },
  action: {
    marginTop: spacing.md,
  },
});
