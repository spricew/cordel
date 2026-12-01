import { StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme/tokens';

import { AppText } from './AppText';

export function FormMessage({ message, tone = 'error' }: { message: string; tone?: 'error' | 'info' }) {
  const isError = tone === 'error';

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.box,
        {
          backgroundColor: isError ? colors.errorContainer : colors.chipInReview,
          borderColor: isError ? '#f3b9b2' : colors.chipInReviewBorder,
        },
      ]}
    >
      <AppText variant="bodySm" color={isError ? colors.onErrorContainer : colors.chipInReviewText}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
