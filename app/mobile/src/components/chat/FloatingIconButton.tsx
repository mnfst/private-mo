import { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { colors, radius, shadows, sizes } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';

type Props = { onPress?: () => void; label: string; children: ReactNode };

/** 38pt white rounded square with the soft floating shadow. */
export function FloatingIconButton({ onPress, label, children }: Props) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: sizes.floatingButton,
    height: sizes.floatingButton,
    borderRadius: radius.iconButton,
    backgroundColor: colors.bubbleBot,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.floating,
  },
});
