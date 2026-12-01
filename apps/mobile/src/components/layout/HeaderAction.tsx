import type { Icon } from '@tabler/icons-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { colors, MIN_TOUCH_TARGET, radius } from '@/theme/tokens';

/* Botón de icono para la barra de navegación (44pt de área táctil). */
export function HeaderAction({
  icon: IconComponent,
  label,
  onPress,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <IconComponent size={22} color={colors.action} strokeWidth={1.8} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radius.full,
  },
  pressed: {
    backgroundColor: colors.hoverMuted,
  },
});
