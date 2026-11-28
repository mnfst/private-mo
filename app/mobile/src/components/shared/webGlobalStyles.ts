import { Platform } from 'react-native';

/** Web only: grayscale smoothing so Alan Sans renders with the same weight as on iOS. */
export function installWebGlobalStyles() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.getElementById('pm-global')) return;
  const style = document.createElement('style');
  style.id = 'pm-global';
  style.textContent = 'html,body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;}';
  document.head.appendChild(style);
}
