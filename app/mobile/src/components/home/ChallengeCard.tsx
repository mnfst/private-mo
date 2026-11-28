import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { colors, radius, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { CoinIcon } from '../shared/CoinIcon';
import { PressableScale } from '../shared/PressableScale';

type Props = {
  title: string;
  /** e.g. "10 - 100" or "50" */
  reward: string;
  illustration: ReactNode;
  onPress?: () => void;
};

export function ChallengeCard({ title, reward, illustration, onPress }: Props) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${title}, ${reward} points`} onPress={onPress} style={styles.card}>
      <View style={styles.illustration}>{illustration}</View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.reward}>{reward}</Text>
      <View style={styles.coin}>
        <CoinIcon />
      </View>
      <ChevronRight size={sizes.chevronSm} color={colors.textPlaceholder} strokeWidth={stroke.regular} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    height: sizes.cardHeight,
    borderRadius: radius.card,
    backgroundColor: colors.cardBg,
    borderWidth: sizes.hairline,
    borderColor: colors.cardBorder,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.cardPadLeft,
    paddingRight: spacing.cardPadRight,
  },
  illustration: {
    width: sizes.cardIllustration,
    height: sizes.cardIllustration,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.cardIllustrationGap,
  },
  title: { flex: 1, ...typography.cardTitle, color: colors.textDefault },
  reward: { ...typography.reward, color: colors.textMuted },
  coin: { marginLeft: spacing.rewardCoinGap, marginRight: spacing.coinChevronGap },
});
