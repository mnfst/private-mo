import { StyleSheet, Text, View } from 'react-native';
import { Check, CheckCheck } from 'lucide-react-native';
import { colors, sizes, spacing, stroke, typography } from '../../theme/tokens';

export type DeliveryStatus = 'sent' | 'read';

/** Shown under the last user message only. */
export function ReadReceipt({ status }: { status: DeliveryStatus }) {
  const Icon = status === 'read' ? CheckCheck : Check;
  return (
    <View style={styles.row} accessibilityLabel={status === 'read' ? 'Read' : 'Sent'}>
      <Text style={styles.label}>{status}</Text>
      <Icon size={sizes.iconSm} color={colors.iconGrey} strokeWidth={stroke.thin} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.readReceiptTop,
  },
  label: { ...typography.meta, color: colors.textMuted },
});
