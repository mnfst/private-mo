import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, SquareUser } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadows, sizes, spacing, stroke } from '../../theme/tokens';
import { MascotAvatar, MascotMode } from '../shared/MascotAvatar';
import { PressableScale } from '../shared/PressableScale';
import { BackButton } from './BackButton';

export type ChatHeaderSegment = 'chat' | 'profile';

type Props = {
  activeSegment?: ChatHeaderSegment;
  onBack?: () => void;
  onSegmentChange?: (segment: ChatHeaderSegment) => void;
  onSearch?: () => void;
  mascotMode?: MascotMode;
};

/** Height of the floating header below the safe area, used to pad the list. */
export const CHAT_HEADER_HEIGHT = spacing.headerTop + sizes.headerRow;

/**
 * No solid bar: floating controls over the conversation, with a top fade so
 * messages disappear under them when scrolling.
 */
export function ChatHeader({ activeSegment = 'chat', onBack, onSegmentChange, onSearch, mascotMode = 'default' }: Props) {
  const insets = useSafeAreaInsets();
  const segment = sizes.headerPillHeight - sizes.headerPillInset * 2;

  return (
    <View pointerEvents="box-none" style={[styles.root, { paddingTop: insets.top + spacing.headerTop }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[colors.chatBg, colors.chatBg, colors.chatBgTransparent]}
        locations={[0, 0.55, 1]}
        style={[StyleSheet.absoluteFill, { height: insets.top + CHAT_HEADER_HEIGHT + spacing.headerToContent }]}
      />
      <View pointerEvents="box-none" style={styles.row}>
        <BackButton onPress={onBack} />

        <View style={styles.pill} accessibilityRole="tablist">
          {(['chat', 'profile'] as const).map((key) => {
            const active = key === activeSegment;
            return (
              <PressableScale
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={key === 'chat' ? 'Chat' : 'Health profile'}
                onPress={() => onSegmentChange?.(key)}
                style={[
                  styles.segment,
                  { width: segment, height: segment, borderRadius: segment / 2 },
                  active && styles.segmentActive,
                ]}
              >
                {key === 'chat' ? (
                  <MascotAvatar mode={mascotMode} size={active ? segment : sizes.headerSegmentIcon + spacing.md} />
                ) : (
                  <SquareUser
                    size={sizes.headerSegmentIcon}
                    color={active ? colors.primary : colors.textPlaceholder}
                    strokeWidth={stroke.thin}
                  />
                )}
              </PressableScale>
            );
          })}
        </View>

        <PressableScale accessibilityRole="button" accessibilityLabel="Search" onPress={onSearch} style={styles.search}>
          <Search size={sizes.headerIcon} color={colors.textPlaceholder} strokeWidth={stroke.heavy} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  row: {
    height: sizes.headerRow,
    paddingHorizontal: spacing.screenX,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pill: {
    position: 'absolute',
    alignSelf: 'center',
    left: '50%',
    marginLeft: -sizes.headerPillWidth / 2,
    width: sizes.headerPillWidth,
    height: sizes.headerPillHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.bubbleBot,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: sizes.headerPillInset,
    ...shadows.floating,
  },
  segment: { alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.bubbleBot, ...shadows.raised },
  search: {
    width: sizes.floatingButton,
    height: sizes.floatingButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
