import { IconCheck } from '@tabler/icons-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radius } from '@/theme/tokens';

export interface SelectableRowProps {
  selected: boolean;
  onToggle: () => void;
  label: string;
  /** radio: selección única; checkbox: múltiple. */
  mode?: 'checkbox' | 'radio';
  disabled?: boolean;
  children: ReactNode;
}

/* Casilla de DESIGN.md: cápsula completa con borde #C8C4BD; marcada pasa
 * a #334149 con la palomita blanca. */
export function SelectableRow({
  selected,
  onToggle,
  label,
  mode = 'checkbox',
  disabled = false,
  children,
}: SelectableRowProps) {
  return (
    <Pressable
      accessibilityRole={mode}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onToggle}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.box, selected && styles.boxSelected]}>
        {selected ? <IconCheck size={14} color={colors.onPrimary} strokeWidth={2.4} /> : null}
      </View>
      <View style={styles.content}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: MIN_TOUCH_TARGET + 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
  },
  pressed: {
    backgroundColor: colors.hoverSurface,
  },
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.checkboxBorder,
    backgroundColor: colors.surface,
  },
  boxSelected: {
    borderColor: colors.action,
    backgroundColor: colors.action,
  },
  content: {
    flex: 1,
  },
});
