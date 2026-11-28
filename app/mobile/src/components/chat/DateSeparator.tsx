import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';
import { WavyLine } from './WavyLine';

/** Full-bleed: cancels the list's side margin so the waves reach the screen edges. */
export function DateSeparator({ label }: { label: string }) {
  return (
    <View style={styles.row} accessibilityRole="header">
      <WavyLine />
      <Text style={styles.label}>{label}</Text>
      <WavyLine />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -spacing.screenX,
    marginTop: spacing.dateTop,
    marginBottom: spacing.dateBottom,
    gap: spacing.dateLabelGap,
  },
  label: { ...typography.meta, color: colors.textPlaceholder },
});
