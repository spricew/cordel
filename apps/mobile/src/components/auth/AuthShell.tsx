import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/components/ui';
import { config } from '@/config/env';
import { appVersion } from '@/config/version';
import { colors, radius, spacing } from '@/theme/tokens';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Screen keyboard edges={['top', 'bottom', 'left', 'right']} contentStyle={styles.content}>
      <View style={styles.brand}>
        <View style={styles.mark}>
          <AppText variant="labelLg" color={colors.onPrimary}>
            C
          </AppText>
        </View>
        <AppText variant="headlineSm">Cordel</AppText>
        {config.appEnv !== 'production' ? (
          <View style={styles.envBadge}>
            <AppText variant="labelSm" color={colors.chipQueuedText}>
              DEV
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.heading}>
        <AppText variant="headlineLg">{title}</AppText>
        <AppText variant="bodyLg" color={colors.muted}>
          {subtitle}
        </AppText>
      </View>

      <View style={styles.panel}>{children}</View>

      <View style={styles.footer}>{footer}</View>

      <AppText variant="dataSm" color={colors.textSubtle} style={styles.version}>
        Versión {appVersion}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
    paddingTop: spacing.xl,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: radius.default,
    backgroundColor: colors.action,
  },
  envBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.chipQueuedBorder,
    backgroundColor: colors.chipQueued,
  },
  heading: {
    gap: spacing.sm,
  },
  version: {
    textAlign: 'center',
  },
  panel: {
    gap: spacing.md + 2,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
});
