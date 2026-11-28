import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '../../theme/tokens';
import { useScreenWidth } from '../shared/ScreenWidth';

export function UserMessage({ text }: { text: string }) {
  const screen = useScreenWidth();
  return (
    <View style={[styles.bubble, { maxWidth: screen * sizes.bubbleMaxRatio }]}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.bubbleUser,
    borderRadius: radius.bubbleUser,
    paddingVertical: spacing.bubblePadY,
    paddingHorizontal: spacing.bubblePadX,
  },
  text: { ...typography.message, color: colors.textOnPrimary },
});
