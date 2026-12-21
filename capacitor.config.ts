import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Must be unique on the Play Store / App Store and can't change after the first release.
  appId: 'com.nudge.app',
  appName: 'Nüdge',
  webDir: 'dist',
  backgroundColor: '#060c20',
  plugins: {
    SplashScreen: {
      // Hidden from code once the app has rendered (src/lib/native.ts).
      launchAutoHide: false,
      launchShowDuration: 0,
      backgroundColor: '#060c20',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0b0c0e',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_nudge',
      iconColor: '#7a5cf5',
      presentationOptions: ['banner', 'sound', 'list'],
    },
  },
};

export default config;
