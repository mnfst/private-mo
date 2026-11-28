import { StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import Svg, { Circle, Rect } from 'react-native-svg';
import { colors, radius, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';

type Props = { title: string; linkLabel: string; onLink?: () => void; onClose?: () => void };

function InfoIcon() {
  const s = sizes.infoIcon;
  return (
    <Svg width={s} height={s} viewBox="0 0 34 34">
      <Circle cx="17" cy="17" r="17" fill={colors.iconGrey} />
      <Circle cx="17" cy="10.5" r="2.4" fill={colors.textOnPrimary} />
      <Rect x="14.8" y="14.5" width="4.4" height="11" rx="2.2" fill={colors.textOnPrimary} />
    </Svg>
  );
}

export function InfoBanner({ title, linkLabel, onLink, onClose }: Props) {
  return (
    <View style={styles.banner}>
      <InfoIcon />
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text accessibilityRole="link" onPress={onLink} style={styles.link}>
          {linkLabel}
        </Text>
      </View>
      <PressableScale accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} hitSlop={spacing.lg}>
        <X size={sizes.closeIcon} color={colors.iconGrey} strokeWidth={stroke.regular} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.bannerBg,
    borderRadius: radius.banner,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.bannerIconLeft,
    paddingRight: spacing.bannerCloseRight,
    paddingVertical: spacing.infoBannerPadY,
  },
  texts: { flex: 1, marginLeft: spacing.bannerIconGap, gap: spacing.xxs },
  title: { ...typography.bodyStrong, color: colors.textStrong },
  link: { ...typography.body, color: colors.primary },
});
