import { useState } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUp, Mic, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';

type Props = {
  onSend: (text: string) => void;
  onAttach?: () => void;
  onMic?: () => void;
  placeholder?: string;
};

const fieldPadY = (sizes.composerField - typography.message.lineHeight) / 2;
const maxFieldHeight = typography.message.lineHeight * sizes.composerMaxLines + fieldPadY * 2;

/** Bottom input on the ambient gradient. Mic swaps to send when there is text. */
export function Composer({ onSend, onAttach, onMic, placeholder = 'Your message' }: Props) {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [height, setHeight] = useState<number>(sizes.composerField);
  const hasText = text.trim().length > 0;

  const send = () => {
    if (!hasText) return;
    onSend(text.trim());
    setText('');
    setHeight(sizes.composerField);
  };

  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[colors.composerTop, colors.chatBg, colors.composerBottom]}
        locations={[0, 0.3, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[colors.composerHint, colors.composerHintClear]}
        start={{ x: 0, y: 1 }}
        end={{ x: 0.6, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.row}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Add an image" onPress={onAttach} style={styles.side}>
          <Plus size={sizes.composerIcon} color={colors.primary} strokeWidth={stroke.regular} />
        </PressableScale>

        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.textPlaceholder}
          multiline
          onContentSizeChange={(e) =>
            setHeight(Math.min(maxFieldHeight, Math.max(sizes.composerField, e.nativeEvent.contentSize.height + (Platform.OS === 'web' ? 0 : fieldPadY * 2))))
          }
          onKeyPress={(e) => {
            // Enter sends on web; Shift+Enter adds a new line.
            const ev = e.nativeEvent as unknown as { key: string; shiftKey?: boolean };
            if (Platform.OS === 'web' && ev.key === 'Enter' && !ev.shiftKey) {
              (e as unknown as { preventDefault: () => void }).preventDefault();
              send();
            }
          }}
          style={[styles.field, { height }]}
          accessibilityLabel="Message"
        />

        {hasText ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Send" onPress={send} style={styles.side}>
            <View style={styles.send}>
              <ArrowUp size={sizes.icon} color={colors.textOnPrimary} strokeWidth={stroke.heavy} />
            </View>
          </PressableScale>
        ) : (
          <PressableScale accessibilityRole="button" accessibilityLabel="Voice message" onPress={onMic} style={styles.side}>
            <Mic size={sizes.composerIcon} color={colors.primary} strokeWidth={stroke.bold} />
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: spacing.lg, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  side: {
    width: sizes.composerButton,
    height: sizes.composerField,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    flex: 1,
    ...typography.message,
    color: colors.textStrong,
    backgroundColor: colors.fieldBg,
    borderWidth: sizes.hairline,
    borderColor: colors.fieldBorder,
    borderRadius: radius.field,
    paddingHorizontal: spacing.xl,
    paddingTop: fieldPadY,
    paddingBottom: fieldPadY,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', resize: 'none' } as object) : null),
  },
  send: {
    width: sizes.sendButton,
    height: sizes.sendButton,
    borderRadius: sizes.sendButton / 2,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
