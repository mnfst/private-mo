import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { motion, spacing } from '../../theme/tokens';
import { BotBubble } from './BotBubble';
import { RevealItem } from './RevealItem';

type Props = {
  /** One short sentence or idea per bubble. Supports **bold** and [links](url). */
  bubbles: string[];
  /** Reveal bubbles one by one (new answers). Off for history. */
  animate?: boolean;
  /** Called each time a bubble appears, so the list can follow. */
  onBubbleShown?: () => void;
  onRevealEnd?: () => void;
};

export function BotMessageGroup({ bubbles, animate = false, onBubbleShown, onRevealEnd }: Props) {
  const [count, setCount] = useState(animate ? 1 : bubbles.length);

  useEffect(() => {
    if (!animate) return;
    if (count >= bubbles.length) {
      onRevealEnd?.();
      return;
    }
    const t = setTimeout(() => setCount((c) => c + 1), motion.revealStagger);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, animate, bubbles.length]);

  useEffect(() => {
    if (animate) onBubbleShown?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  return (
    <View style={styles.group} accessibilityRole="text">
      {bubbles.slice(0, count).map((text, i) => (
        <RevealItem key={i} animate={animate}>
          <BotBubble text={text} />
        </RevealItem>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.bubbleGap, alignItems: 'flex-start' },
});
