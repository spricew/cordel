import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

import { AppText } from './AppText';

/* Encabezado de columna de DESIGN.md: label-sm en mayúsculas, #7E878C. */
export function SectionHeader({ title, trailing }: { title: string; trailing?: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="labelSm" color={colors.textSubtle} style={styles.upper}>
        {title}
      </AppText>
      {trailing !== undefined ? (
        <AppText variant="dataSm" color={colors.textSubtle}>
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
    justifyContent: 'space-between',
  },
  upper: {
    textTransform: 'uppercase',
    letterSpacing: 0.55,
  },
});
