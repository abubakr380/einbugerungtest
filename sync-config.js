// The mobile build writes an explicit HTTPS endpoint into its bundled copy.
export const PRODUCTION_API = 'https://eintest-progress.abubabakr.workers.dev';
export const SYNC_API = !globalThis.Capacitor?.isNativePlatform?.() &&
  ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname)
  ? 'http://127.0.0.1:8787'
  : PRODUCTION_API;
