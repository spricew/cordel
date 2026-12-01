import type { UserSummary } from '@cordel/types';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar } from '@/components/ui';
import { colors } from '@/theme/tokens';

export function MemberLine({ user, trailing }: { user: UserSummary; trailing?: string }) {
  return (
    <View style={styles.row}>
      <Avatar name={user.name} seed={user.id} size={32} />
      <View style={styles.body}>
        <AppText variant="labelMd" numberOfLines={1}>
          {user.name}
        </AppText>
        <AppText variant="dataSm" color={colors.textSubtle} numberOfLines={1}>
          {user.email}
        </AppText>
      </View>
      {trailing !== undefined ? (
        <AppText variant="labelSm" color={colors.clay}>
          {trailing}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  body: {
    flex: 1,
  },
});
