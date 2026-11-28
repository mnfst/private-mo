import { ComponentType } from 'react';
import { View } from 'react-native';
import { LucideProps } from 'lucide-react-native';
import { colors, sizes, stroke } from '../../theme/tokens';

type Props = { Icon: ComponentType<LucideProps>; warm?: boolean };

/** Placeholder illustration (48pt). Replace with real artwork per challenge. */
export function ChallengeIllustration({ Icon, warm }: Props) {
  const s = sizes.cardIllustration;
  return (
    <View
      style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: colors.illustrationBg, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon size={sizes.composerIcon} color={warm ? colors.illustrationWarm : colors.illustrationAccent} strokeWidth={stroke.regular} />
    </View>
  );
}
