import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '../../theme/tokens';
import { RichText } from '../shared/RichText';
import { useScreenWidth } from '../shared/ScreenWidth';

type Props = { text?: string; children?: ReactNode };

/** White, left-aligned bubble. No tail, no shadow, no avatar. */
export function BotBubble({ text, children }: Props) {
  const screen = useScreenWidth();
  return (
    <View style={[styles.bubble, { maxWidth: screen * sizes.bubbleMaxRatio }]}>
      {text != null ? <RichText style={styles.text}>{text}</RichText> : children}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.bubbleBot,
    borderRadius: radius.bubble,
    paddingVertical: spacing.bubblePadY,
    paddingHorizontal: spacing.bubblePadX,
  },
  text: { ...typography.message, color: colors.textStrong },
});
