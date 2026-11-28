import { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, referenceDevice } from '../../theme/tokens';
import { ScreenWidthProvider } from './ScreenWidth';

function wantsDeviceInsets() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('device') === '1';
}

/**
 * Web only. On a wide window, renders the app inside a 440pt reference frame.
 * With ?device=1, fakes the iPhone safe areas so screenshots line up with the references.
 * Native: renders children untouched.
 */
export function DevicePreview({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const real = useSafeAreaInsets();
  if (Platform.OS !== 'web') return <>{children}</>;

  const fake = wantsDeviceInsets();
  const insets = fake
    ? { top: referenceDevice.insetTop, bottom: referenceDevice.insetBottom, left: 0, right: 0 }
    : real;
  const framed = width > referenceDevice.width + 60;
  const frameWidth = framed ? referenceDevice.width : width;

  return (
    <View style={[styles.backdrop, framed && { backgroundColor: colors.devBackdrop }]}>
      <View style={[styles.frame, { width: frameWidth }, framed && { maxHeight: referenceDevice.height }]}>
        <SafeAreaInsetsContext.Provider value={insets}>
          <ScreenWidthProvider width={frameWidth}>{children}</ScreenWidthProvider>
        </SafeAreaInsetsContext.Provider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { flex: 1, alignSelf: 'center', overflow: 'hidden', height: '100%' },
});
