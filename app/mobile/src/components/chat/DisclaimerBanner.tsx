import { Linking, StyleSheet, Text, View } from 'react-native';
import { MASCOT_NAME, PRIVACY_URL } from '../../config';
import { colors, radius, spacing, typography } from '../../theme/tokens';

type Props = { onLearnMore?: () => void };

export function DisclaimerBanner({ onLearnMore }: Props) {
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>
        {MASCOT_NAME} is an AI that can make mistakes. For your safety, our doctors review some conversations.{' '}
        <Text
          accessibilityRole="link"
          style={styles.link}
          onPress={onLearnMore ?? (() => Linking.openURL(PRIVACY_URL))}
        >
          Learn more
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.surfaceTint,
    borderRadius: radius.banner,
    paddingVertical: spacing.bannerPadY,
    paddingHorizontal: spacing.bannerPadX,
  },
  text: { ...typography.meta, color: colors.textDefault },
  link: { ...typography.metaLink, color: colors.primary },
});
