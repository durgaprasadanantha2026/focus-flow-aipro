// Minimal service worker. Chrome on Android needs a fetch handler before it
// will build a WebAPK instead of a plain home-screen shortcut.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
