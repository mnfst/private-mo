import { StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.sectionTitle, color: colors.textStrong, marginTop: spacing.sectionTop, marginBottom: spacing.sectionTitleBottom },
});
