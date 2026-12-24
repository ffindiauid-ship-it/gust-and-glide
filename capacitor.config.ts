import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gustandglide.arcade',
  appName: 'Gust & Glide',
  webDir: 'dist',
  backgroundColor: '#4D96C9',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#4D96C9',
  },
};

export default config;
