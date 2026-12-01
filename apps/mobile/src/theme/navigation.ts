import type { NativeStackNavigationOptions } from 'expo-router';

import { colors, fontFamily } from './tokens';

export const stackScreenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.canvas },
  headerShadowVisible: false,
  headerTintColor: colors.action,
  headerTitleStyle: { fontFamily: fontFamily.medium, fontSize: 17, color: colors.onSurface },
  headerBackButtonDisplayMode: 'minimal',
  contentStyle: { backgroundColor: colors.canvas },
};
