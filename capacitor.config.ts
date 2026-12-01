import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dogra.digitalservices',
  appName: 'Dogra Digital Services',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
