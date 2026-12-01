import type { Icon } from '@tabler/icons-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radius } from '@/theme/tokens';

import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: Icon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  style?: ViewStyle;
}

const VARIANTS: Record<
  ButtonVariant,
  { background: string; pressed: string; border: string; text: string }
> = {
  primary: {
    background: colors.action,
    pressed: colors.actionPressed,
    border: 'transparent',
    text: colors.onPrimary,
  },
  secondary: {
    background: colors.panel,
    pressed: colors.hoverSurface,
    border: colors.border,
    text: colors.action,
  },
  ghost: {
    background: 'transparent',
    pressed: colors.hoverMuted,
    border: 'transparent',
    text: colors.muted,
  },
  danger: {
    background: colors.panel,
    pressed: colors.errorContainer,
    border: colors.border,
    text: colors.error,
  },
};

/* DESIGN.md: cápsula completa, md 44px / lg 48px, label-md en md y
 * label-lg en lg. */
const SIZES: Record<ButtonSize, { height: number; paddingHorizontal: number }> = {
  md: { height: MIN_TOUCH_TARGET, paddingHorizontal: 20 },
  lg: { height: 48, paddingHorizontal: 24 },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: IconComponent,
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityHint,
  style,
}: ButtonProps) {
  const tone = VARIANTS[variant];
  const dimensions = SIZES[size];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: dimensions.height,
          minWidth: dimensions.height,
          paddingHorizontal: dimensions.paddingHorizontal,
          backgroundColor: pressed ? tone.pressed : tone.background,
          borderColor: tone.border,
          opacity: disabled ? 0.5 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="small" color={tone.text} />
        ) : IconComponent !== undefined ? (
          <IconComponent size={18} color={tone.text} strokeWidth={1.8} />
        ) : null}
        <AppText variant={size === 'lg' ? 'labelLg' : 'labelMd'} color={tone.text}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: 1,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
