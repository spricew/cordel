import { StyleSheet, View } from 'react-native';

import { ACCENT_COLORS, accentFor, getInitials } from '@/lib/presentation';
import { radius } from '@/theme/tokens';

import { AppText } from './AppText';

export interface AvatarProps {
  name: string;
  seed?: string;
  size?: number;
  shape?: 'circle' | 'rounded';
}

export function Avatar({ name, seed, size = 40, shape = 'circle' }: AvatarProps) {
  const palette = ACCENT_COLORS[accentFor(seed ?? name)];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: shape === 'circle' ? radius.full : radius.default,
          backgroundColor: palette.background,
        },
      ]}
    >
      <AppText variant={size >= 44 ? 'labelLg' : 'labelMd'} color={palette.text}>
        {getInitials(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
