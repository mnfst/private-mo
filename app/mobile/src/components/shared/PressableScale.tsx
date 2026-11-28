import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { opacity } from '../../theme/tokens';

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

/** Pressable with the shared pressed feedback (opacity dip). */
export function PressableScale({ style, ...rest }: Props) {
  return (
    <Pressable
      {...rest}
      style={({ pressed }) => [style, pressed && { opacity: opacity.pressed }]}
    />
  );
}
