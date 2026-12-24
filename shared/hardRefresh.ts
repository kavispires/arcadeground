/**
 * Reloads the newest deployed build, skipping any stale PWA state: unregisters every service worker
 * (a fresh one registers on the next load), deletes all Cache Storage (Workbox's precache included),
 * then reloads the page.
 */
export async function hardRefresh(): Promise<void> {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
  window.location.reload();
}
