import { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Search, Smile } from 'lucide-react-native';
import { colors, radius, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { CoinIcon } from '../shared/CoinIcon';
import { PressableScale } from '../shared/PressableScale';

type Props = {
  initials: string;
  onAvatar?: () => void;
  onPoints?: () => void;
  onChat?: () => void;
};

function TopButton({ label, onPress, children }: { label: string; onPress?: () => void; children: ReactNode }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.button}>
      {children}
    </PressableScale>
  );
}

/** Sits on the peach gradient: initials avatar, translucent search, two light buttons. */
export function HomeTopBar({ initials, onAvatar, onPoints, onChat }: Props) {
  return (
    <View style={styles.row}>
      <PressableScale accessibilityRole="button" accessibilityLabel="Profile" onPress={onAvatar} style={styles.avatar}>
        <Text style={styles.initials}>{initials}</Text>
      </PressableScale>
      <View style={styles.search}>
        <Search size={sizes.icon} color={colors.textPlaceholder} strokeWidth={stroke.bold} />
        <TextInput
          placeholder="Search"
          placeholderTextColor={colors.textPlaceholder}
          style={styles.searchInput}
          accessibilityLabel="Search"
        />
      </View>
      <TopButton label="Points" onPress={onPoints}>
        <CoinIcon size={sizes.icon} />
      </TopButton>
      <TopButton label="Open chat" onPress={onChat}>
        <View style={styles.chatIcon}>
          <Smile size={sizes.iconSm} color={colors.textOnPrimary} strokeWidth={stroke.bold} />
        </View>
      </TopButton>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.topBarGap,
    paddingHorizontal: spacing.screenX,
    height: sizes.topBarItem,
  },
  avatar: {
    width: sizes.topBarItem,
    height: sizes.topBarItem,
    borderRadius: radius.avatar,
    backgroundColor: colors.avatarInitialsBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { ...typography.initials, color: colors.textOnPrimary },
  search: {
    flex: 1,
    height: sizes.topBarItem,
    borderRadius: radius.pill,
    backgroundColor: colors.searchPillBg,
    borderWidth: sizes.hairline,
    borderColor: colors.searchPillBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.textStrong, padding: 0 },
  button: {
    width: sizes.topBarItem,
    height: sizes.topBarItem,
    borderRadius: radius.avatar,
    backgroundColor: colors.topBarButtonBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatIcon: {
    width: sizes.icon,
    height: sizes.iconSm,
    borderRadius: spacing.xs,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
