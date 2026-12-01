import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radius } from '@/theme/tokens';

import { AppText } from './AppText';

export interface Option<T extends string> {
  value: T;
  label: string;
}

export interface OptionGroupProps<T extends string> {
  label?: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Desplazamiento horizontal en lugar de saltar de línea. */
  scrollable?: boolean;
}

/* Control segmentado de DESIGN.md: canal #EFECE6 y la opción elegida
 * como cápsula blanca con borde de nivel 1. */
export function OptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  scrollable = false,
}: OptionGroupProps<T>) {
  const items = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="radio"
        accessibilityState={{ selected, disabled }}
        accessibilityLabel={option.label}
        disabled={disabled}
        onPress={() => onChange(option.value)}
        hitSlop={4}
        style={[styles.option, selected && styles.selected]}
      >
        <AppText variant="labelMd" color={selected ? colors.action : colors.muted}>
          {option.label}
        </AppText>
      </Pressable>
    );
  });

  return (
    <View style={styles.wrapper}>
      {label !== undefined ? (
        <AppText variant="labelMd" color={colors.onSurfaceVariant}>
          {label}
        </AppText>
      ) : null}
      {scrollable ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityRole="radiogroup"
          contentContainerStyle={styles.track}
        >
          {items}
        </ScrollView>
      ) : (
        <View accessibilityRole="radiogroup" style={[styles.track, styles.wrap]}>
          {items}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  track: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.hoverMuted,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  option: {
    minHeight: MIN_TOUCH_TARGET - 8,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selected: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
  },
});
