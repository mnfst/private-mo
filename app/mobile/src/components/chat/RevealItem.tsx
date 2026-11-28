import { ReactNode, useEffect, useState } from 'react';
import { Animated } from 'react-native';
import { motion } from '../../theme/tokens';

type Props = { delay?: number; animate?: boolean; children: ReactNode; onShown?: () => void };

/** Fade + small slide-up entrance. */
export function RevealItem({ delay = 0, animate = true, children, onShown }: Props) {
  const [progress] = useState(() => new Animated.Value(animate ? 0 : 1));

  useEffect(() => {
    if (!animate) return;
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: motion.revealDuration,
      delay,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => finished && onShown?.());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [motion.revealSlide, 0] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
