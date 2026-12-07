import type { CapacitorConfig } from '@capacitor/cli'

// The Android app is a shell around the deployed workspace: it loads the live
// site, so the app stays current without shipping a new APK.
//
// Point `server.url` at your own deployment once it exists (for example
// https://focusflow.your-subdomain.workers.dev/app) and rebuild.
const serverUrl = process.env.CAP_SERVER_URL ?? 'https://focusflow-ai-n70kfe.freebuff.site/app'

const config: CapacitorConfig = {
  appId: 'com.focusflow.ai',
  appName: 'FocusFlow AI',
  webDir: 'dist/client',
  server: {
    url: serverUrl,
    androidScheme: 'https',
    allowNavigation: ['*'],
  },
  android: {
    allowMixedContent: false,
  },
}

export default config
