import { useState } from 'react';
import { Image, ImageSourcePropType, Modal, Pressable, StyleSheet, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, sizes, spacing, stroke } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';
import { useScreenWidth } from '../shared/ScreenWidth';

type Props = { source: ImageSourcePropType; width: number; height: number };

/**
 * Right-aligned image with no bubble background. Tap opens it full screen.
 * A caption, if any, is a separate UserMessage rendered below.
 */
export function ImageMessage({ source, width, height }: Props) {
  const [open, setOpen] = useState(false);
  const screen = useScreenWidth();
  const insets = useSafeAreaInsets();
  const w = Math.min(sizes.imageMaxWidth, width);
  const h = (w / width) * height;

  return (
    <>
      <PressableScale
        accessibilityRole="imagebutton"
        accessibilityLabel="Open image"
        onPress={() => setOpen(true)}
        style={styles.thumbWrap}
      >
        <Image source={source} style={[styles.thumb, { width: w, height: h }]} />
      </PressableScale>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)} accessibilityLabel="Close image">
          <Image source={source} resizeMode="contain" style={{ width: screen, height: (screen / width) * height }} />
          <View style={[styles.close, { top: insets.top + spacing.lg }]}>
            <X size={sizes.icon} color={colors.textOnPrimary} strokeWidth={stroke.regular} />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  thumbWrap: { alignSelf: 'flex-end' },
  thumb: { borderRadius: radius.image, backgroundColor: colors.surfaceTint },
  overlay: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: spacing.screenX },
});
