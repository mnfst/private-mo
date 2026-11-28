import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { colors, sizes } from '../../theme/tokens';

/** Reward point coin shown next to point amounts. */
export function CoinIcon({ size = sizes.coin }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" accessibilityLabel="points">
      <Defs>
        <RadialGradient id="coin" cx="35%" cy="35%" r="70%">
          <Stop offset="0" stopColor={colors.coinLight} />
          <Stop offset="1" stopColor={colors.coinDark} />
        </RadialGradient>
      </Defs>
      <Circle cx="10" cy="10.5" r="9" fill="url(#coin)" />
      <Path d="M11 2.5 q3 -1 4.5 1.5 q-3 1 -4.5 -1.5z" fill={colors.coinLeaf} />
    </Svg>
  );
}
