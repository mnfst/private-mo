import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, sizes, spacing, typography } from '../../theme/tokens';
import { PressableScale } from '../shared/PressableScale';

type Props<T extends string> = { options: readonly T[]; value: T; onChange: (v: T) => void };

export function SegmentedFilter<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt === value;
        return (
          <PressableScale
            key={opt}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt)}
            style={[styles.item, active && styles.itemActive]}
          >
            <Text style={[styles.label, { color: active ? colors.primary : colors.textMuted }]}>{opt}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  item: {
    height: sizes.filterHeight,
    paddingHorizontal: spacing.filterPadX,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  itemActive: { backgroundColor: colors.surfaceTint },
  label: { ...typography.filter },
});
