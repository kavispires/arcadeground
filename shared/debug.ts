const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Developer tools (sprite inspectors, unlock-all, test shortcuts) show on localhost or with `?debug=true`.
 * This is a convenience gate, not authentication.
 */
export function isDebugMode(location: Pick<Location, 'hostname' | 'search'> = window.location): boolean {
  return LOCAL_HOSTS.has(location.hostname) || new URLSearchParams(location.search).get('debug') === 'true';
}
