import { ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LucideProps } from 'lucide-react-native';
import { blur, colors, radius, shadows, sizes, spacing, stroke, typography } from '../../theme/tokens';
import { MascotAvatar } from '../shared/MascotAvatar';
import { PressableScale } from '../shared/PressableScale';

export type TabItem = { key: string; label: string; Icon: ComponentType<LucideProps> };

type Props = {
  tabs: TabItem[];
  active: string;
  onChange: (key: string) => void;
  onMascotPress: () => void;
};

/** Floating frosted pill with 4 tabs, plus a separate mascot circle that opens the chat. */
export function BottomTabBar({ tabs, active, onChange, onMascotPress }: Props) {
  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.barShadow}>
        <BlurView intensity={blur.tabBar} tint="light" style={styles.bar}>
          <View style={styles.barFill} accessibilityRole="tablist">
            {tabs.map(({ key, label, Icon }) => {
              const isActive = key === active;
              const color = isActive ? colors.primary : colors.tabInactive;
              return (
                <PressableScale
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  onPress={() => onChange(key)}
                  style={[styles.tab, isActive && styles.tabActive]}
                >
                  <Icon size={sizes.tabIcon} color={color} strokeWidth={stroke.regular} />
                  <Text style={[styles.label, { color }]}>{label}</Text>
                </PressableScale>
              );
            })}
          </View>
        </BlurView>
      </View>
      <PressableScale accessibilityRole="button" accessibilityLabel="Open chat" onPress={onMascotPress} style={styles.fab}>
        <MascotAvatar size={sizes.mascotFab - sizes.hairline * 2} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: spacing.screenX,
    right: spacing.screenX,
    bottom: spacing.tabBarBottom,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.tabBarFabGap,
  },
  barShadow: { flex: 1, borderRadius: radius.pill, ...shadows.floating },
  bar: {
    height: sizes.tabBarHeight,
    borderRadius: radius.pill,
    overflow: 'hidden',
    borderWidth: sizes.hairline,
    borderColor: colors.tabBarBorder,
  },
  barFill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.tabBarPad,
    backgroundColor: colors.tabBarBg,
  },
  tab: {
    flex: 1,
    height: sizes.tabActiveHeight,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
  },
  tabActive: { backgroundColor: colors.tabActiveBg },
  label: { ...typography.tabLabel },
  fab: {
    width: sizes.mascotFab,
    height: sizes.mascotFab,
    borderRadius: sizes.mascotFab / 2,
    borderWidth: sizes.hairline,
    borderColor: colors.tabBarBorder,
    backgroundColor: colors.tabBarBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadows.floating,
  },
});
