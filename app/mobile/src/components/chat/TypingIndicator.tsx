import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { colors, motion, opacity, sizes, spacing, typography } from '../../theme/tokens';
import { BotBubble } from './BotBubble';

function Dot({ index }: { index: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(index * (motion.typingDotDuration / 2)),
        Animated.timing(v, { toValue: 1, duration: motion.typingDotDuration, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: motion.typingDotDuration, useNativeDriver: true }),
        Animated.delay((2 - index) * (motion.typingDotDuration / 2)),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [index, v]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [opacity.typingDotMin, 1] }),
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -spacing.xxs] }) }],
        },
      ]}
    />
  );
}

/** White bot bubble with three pulsing dots. */
export function TypingIndicator() {
  return (
    <View accessibilityLabel="Typing" accessibilityLiveRegion="polite">
      <BotBubble>
        <View style={styles.dots}>
          {[0, 1, 2].map((i) => (
            <Dot key={i} index={i} />
          ))}
        </View>
      </BotBubble>
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, height: typography.message.lineHeight, paddingHorizontal: spacing.xs },
  dot: {
    width: sizes.typingDot,
    height: sizes.typingDot,
    borderRadius: sizes.typingDot / 2,
    backgroundColor: colors.textPlaceholder,
  },
});
