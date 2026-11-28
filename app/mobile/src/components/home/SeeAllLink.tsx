import { StyleSheet, Text, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { colors, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';

export function SeeAllLink({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <PressableScale accessibilityRole="link" onPress={onPress} style={styles.row}>
      <View style={styles.illustrationSlot}>
        <View style={styles.circle}>
          <Plus size={sizes.iconSm} color={colors.textOnPrimary} strokeWidth={stroke.heavy} />
        </View>
      </View>
      <Text style={styles.label}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Aligned with ChallengeCard: same left padding and illustration slot.
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.cardPadLeft + sizes.hairline, marginTop: spacing.seeAllTop },
  illustrationSlot: { width: sizes.cardIllustration, alignItems: 'center', marginRight: spacing.cardIllustrationGap },
  circle: {
    width: sizes.seeAllCircle,
    height: sizes.seeAllCircle,
    borderRadius: sizes.seeAllCircle / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...typography.link, color: colors.primary },
});
