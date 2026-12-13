import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface NativeLifecycleHandlers {
  onBackground: () => void;
  onResume: () => void;
  onBackButton: () => void;
}

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): 'android' | 'ios' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

export async function exitNativeApp(): Promise<void> {
  // iOS App Store guidelines prohibit programmatic app exit; restrict strictly to Android
  if (getNativePlatform() !== 'android') return;
  try {
    await App.exitApp();
  } catch {
    // Safe no-op if platform disallows exit
  }
}

/**
 * Configures native Capacitor lifecycle hooks (Android & iOS compatible):
 * - Fullscreen edge-to-edge dark status bar
 * - Reliable background/resume persistence & audio pause
 * - Android hardware/gesture Back Button routing
 */
export function initNativeBridge(handlers: NativeLifecycleHandlers): void {
  if (!isNativeApp()) return;

  const platform = getNativePlatform();
  document.documentElement.classList.add('is-native-app', `is-native-${platform}`);

  // Configure immersive edge-to-edge dark status bar on native devices
  void (async () => {
    try {
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.setStyle({ style: Style.Dark });
      if (platform === 'android') {
        await StatusBar.setBackgroundColor({ color: '#141c2e' });
        await StatusBar.hide();
      }
    } catch {
      // Safe no-op if StatusBar plugin is unavailable on OEM WebView
    }
  })();

  let wasActive = true;

  void App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive && wasActive) {
      wasActive = false;
      handlers.onBackground();
    } else if (isActive && !wasActive) {
      wasActive = true;
      handlers.onResume();
    }
  });

  void App.addListener('pause', () => {
    if (wasActive) {
      wasActive = false;
      handlers.onBackground();
    }
  });

  void App.addListener('resume', () => {
    if (!wasActive) {
      wasActive = true;
      handlers.onResume();
    }
  });

  if (platform === 'android') {
    void App.addListener('backButton', () => {
      handlers.onBackButton();
    });
  }
}
