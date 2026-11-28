import { useEffect, useState } from 'react';
import { Animated } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import { colors, motion, sizes, stroke } from '../../theme/tokens';
import { FloatingIconButton } from './FloatingIconButton';

type Props = { visible: boolean; onPress: () => void };

/** Shown only when the user has scrolled away from the newest message. */
export function ScrollToBottomButton({ visible, onPress }: Props) {
  const [fade] = useState(() => new Animated.Value(visible ? 1 : 0));
  useEffect(() => {
    Animated.timing(fade, { toValue: visible ? 1 : 0, duration: motion.fade, useNativeDriver: true }).start();
  }, [visible, fade]);

  return (
    <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={{ opacity: fade }}>
      <FloatingIconButton label="Scroll to latest message" onPress={onPress}>
        <ChevronDown size={sizes.icon} color={colors.iconGrey} strokeWidth={stroke.regular} />
      </FloatingIconButton>
    </Animated.View>
  );
}
