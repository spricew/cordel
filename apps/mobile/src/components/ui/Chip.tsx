import { StyleSheet, View } from 'react-native';

import type { ChipTone } from '@/lib/presentation';
import { colors, radius } from '@/theme/tokens';

import { AppText } from './AppText';

const TONES: Record<ChipTone, { background: string; border: string; text: string }> = {
  neutral: { background: '#fcefe2', border: colors.tertiaryFixedDim, text: colors.onTertiaryFixedVariant },
  'in-review': {
    background: colors.chipInReview,
    border: colors.chipInReviewBorder,
    text: colors.chipInReviewText,
  },
  active: { background: colors.chipActive, border: colors.chipActiveBorder, text: colors.chipActiveText },
  queued: { background: colors.chipQueued, border: colors.chipQueuedBorder, text: colors.chipQueuedText },
};

export interface ChipProps {
  label: string;
  tone?: ChipTone;
  dot?: boolean;
}

export function Chip({ label, tone = 'neutral', dot = false }: ChipProps) {
  const palette = TONES[tone];

  return (
    <View style={[styles.chip, { backgroundColor: palette.background, borderColor: palette.border }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: palette.text }]} /> : null}
      <AppText variant="labelSm" color={palette.text}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.full,
  },
});
