import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, sizes } from '../../theme/tokens';

/** Squiggle that fills its container's width. */
export function WavyLine() {
  const [width, setWidth] = useState(0);
  const h = sizes.waveHeight;
  const mid = h / 2;
  const half = sizes.wavePeriod / 2;
  let d = `M0 ${mid}`;
  for (let x = 0, up = true; x < width; x += half, up = !up) {
    d += ` q${half / 2} ${up ? -sizes.waveAmplitude * 2 : sizes.waveAmplitude * 2} ${half} 0`;
  }
  return (
    <View style={{ flex: 1, height: h }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={h}>
          <Path d={d} stroke={colors.divider} strokeWidth={sizes.hairline} fill="none" />
        </Svg>
      )}
    </View>
  );
}
