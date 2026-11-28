import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  AlanSans_400Regular,
  AlanSans_500Medium,
  AlanSans_600SemiBold,
  AlanSans_700Bold,
  useFonts,
} from '@expo-google-fonts/alan-sans';
import { DevicePreview } from '../components/shared/DevicePreview';
import { installWebGlobalStyles } from '../components/shared/webGlobalStyles';

installWebGlobalStyles();

export default function RootLayout() {
  const [loaded] = useFonts({ AlanSans_400Regular, AlanSans_500Medium, AlanSans_600SemiBold, AlanSans_700Bold });
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <DevicePreview>
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      </DevicePreview>
    </SafeAreaProvider>
  );
}
