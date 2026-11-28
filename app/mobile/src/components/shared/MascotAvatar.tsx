import { Image, View } from 'react-native';
import { colors } from '../../theme/tokens';

export type MascotMode = 'default' | 'private';

const art = {
  default: {
    head: require('../../../assets/mascot/mo-default-head.png'),
    full: require('../../../assets/mascot/mo-default.png'),
  },
  private: {
    head: require('../../../assets/mascot/mo-private-head.png'),
    full: require('../../../assets/mascot/mo-private.png'),
  },
} as const;

type Props = {
  size: number;
  /** "private" when the conversation runs on the zero data retention model. */
  mode?: MascotMode;
  /** "head": round avatar. "full": full-body artwork, no clipping. */
  variant?: 'head' | 'full';
};

export function MascotAvatar({ size, mode = 'default', variant = 'head' }: Props) {
  const label = mode === 'private' ? 'Mascot, private mode' : 'Mascot';
  if (variant === 'full') {
    return <Image accessibilityLabel={label} source={art[mode].full} style={{ width: size, height: size }} />;
  }
  return (
    <View
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: colors.mascotBg }}
    >
      <Image source={art[mode].head} style={{ width: size, height: size }} />
    </View>
  );
}
