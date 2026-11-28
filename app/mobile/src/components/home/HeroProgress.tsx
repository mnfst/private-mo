import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { MascotAvatar } from '../shared/MascotAvatar';
import { useScreenWidth } from '../shared/ScreenWidth';

type Props = {
  points: number;
  /** 0..1 share of the daily goal. */
  progress: number;
  unit?: string;
  subtitle: string;
};

/**
 * Half-arc gauge with the mascot standing on a white hill, then the points headline.
 * Render it on top of the peach gradient: the hill turns the page white below it.
 */
export function HeroProgress({ points, progress, unit = 'points', subtitle }: Props) {
  const screen = useScreenWidth();
  const d = sizes.heroArc;
  const sw = sizes.heroArcStroke;
  const r = (d - sw) / 2;
  const cx = d / 2;
  const cy = d / 2;
  const track = `M ${sw / 2} ${cy} A ${r} ${r} 0 0 1 ${d - sw / 2} ${cy}`;
  const p = Math.max(0, Math.min(1, progress));
  const angle = Math.PI * (1 - p);
  const ex = cx + r * Math.cos(angle);
  const ey = cy - r * Math.sin(angle);
  const done = `M ${sw / 2} ${cy} A ${r} ${r} 0 0 1 ${ex} ${ey}`;
  const hill = `M0 ${sizes.heroHillCurve} Q${screen / 2} ${-sizes.heroHillCurve} ${screen} ${sizes.heroHillCurve} L${screen} ${sizes.heroHill} L0 ${sizes.heroHill} Z`;

  return (
    <View accessibilityLabel={`${points} ${unit} today`}>
      <View style={styles.stage}>
        <Svg width={d} height={d / 2} style={styles.arc}>
          <Path d={track} stroke={colors.homeArcTrack} strokeWidth={sw} fill="none" />
          <Path d={done} stroke={colors.homeArcProgress} strokeWidth={sw} strokeLinecap="round" fill="none" />
        </Svg>
        <Svg width={screen} height={sizes.heroHill} style={styles.hill}>
          <Path d={hill} fill={colors.pageBg} />
        </Svg>
        <View style={styles.mascot}>
          <MascotAvatar size={sizes.heroMascot} variant="full" />
        </View>
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>
          {points} {unit} today
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    marginTop: spacing.heroArcTop,
    height: sizes.heroArc / 2 + sizes.heroHill - sizes.heroHillCurve,
    alignItems: 'center',
  },
  arc: { position: 'absolute', top: 0 },
  hill: { position: 'absolute', top: sizes.heroArc / 2 - sizes.heroHillCurve, left: 0 },
  mascot: { position: 'absolute', top: sizes.heroArc / 2 - sizes.heroMascot * sizes.heroMascotAboveHill },
  texts: { alignItems: 'center', backgroundColor: colors.pageBg, paddingBottom: spacing.heroBottom },
  title: { ...typography.heroTitle, color: colors.textStrong, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textSubtle, marginTop: spacing.heroSubtitleTop, textAlign: 'center' },
});
