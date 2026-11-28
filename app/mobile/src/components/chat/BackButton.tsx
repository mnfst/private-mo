import { ChevronLeft } from 'lucide-react-native';
import { colors, sizes, stroke } from '../../theme/tokens';
import { FloatingIconButton } from './FloatingIconButton';

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <FloatingIconButton label="Back" onPress={onPress}>
      <ChevronLeft size={sizes.icon} color={colors.iconGrey} strokeWidth={stroke.regular} />
    </FloatingIconButton>
  );
}
