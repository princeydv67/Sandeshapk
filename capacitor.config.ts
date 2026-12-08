import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sandesh.app',
  appName: 'Sandesh',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
