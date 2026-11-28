import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '../../theme/tokens';
import { MascotAvatar } from '../shared/MascotAvatar';

type Props = { title: string; subtitle: string; progress: number; startLabel: string; endLabel: string };

export function RankCard({ title, subtitle, progress, startLabel, endLabel }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <View style={styles.trackWrap}>
        <View style={styles.track} />
        <View style={[styles.runner, { left: `${Math.round(progress * 100)}%` }]}>
          <MascotAvatar size={sizes.rankRunner} />
        </View>
      </View>
      <View style={styles.labels}>
        <Text style={styles.label}>{startLabel}</Text>
        <Text style={styles.label}>{endLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    backgroundColor: colors.cardBg,
    borderWidth: sizes.hairline,
    borderColor: colors.cardBorder,
    padding: spacing.rankCardPad,
    marginTop: spacing.rankCardTop,
  },
  title: { ...typography.heroTitle, color: colors.textStrong },
  subtitle: { ...typography.body, color: colors.textSubtle },
  trackWrap: { marginTop: spacing.rankTrackTop, height: sizes.rankRunner, justifyContent: 'center' },
  track: { height: sizes.rankTrack, borderRadius: radius.pill, backgroundColor: colors.rankTrack },
  runner: { position: 'absolute' },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.rankLabelsTop },
  label: { ...typography.body, color: colors.textPlaceholder },
});
