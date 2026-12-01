import { forwardRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { colors, radius, spacing, typography } from '@/theme/tokens';

import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  hint?: string;
}

/* DESIGN.md: cápsula blanca con borde #DDD9D2; en foco el borde pasa a
 * #334149 sin anillo de color. El multilínea usa radio de contenedor. */
export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  { label, error, hint, multiline, onFocus, onBlur, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const borderColor = error !== undefined ? colors.error : focused ? colors.action : colors.inputBorder;

  return (
    <View style={styles.field}>
      <AppText variant="labelMd" color={colors.onSurfaceVariant}>
        {label}
      </AppText>
      <TextInput
        ref={ref}
        {...props}
        multiline={multiline}
        accessibilityLabel={label}
        placeholderTextColor={colors.placeholder}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[styles.input, multiline === true && styles.multiline, { borderColor }]}
      />
      {error !== undefined ? (
        <AppText variant="bodySm" color={colors.error} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint !== undefined ? (
        <AppText variant="bodySm" color={colors.textSubtle}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  input: {
    ...typography.bodyLg,
    lineHeight: undefined,
    minHeight: 48,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderRadius: radius.full,
    backgroundColor: colors.panel,
    color: colors.onSurface,
  },
  multiline: {
    minHeight: 104,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    textAlignVertical: 'top',
  },
});
