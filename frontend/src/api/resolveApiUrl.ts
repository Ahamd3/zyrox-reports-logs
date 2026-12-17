/**
 * Work out which host the API lives on.
 *
 * A phone that opens http://192.168.1.23:5173 cannot reach 127.0.0.1:8000: on a
 * phone 127.0.0.1 means the phone itself. So when nothing usable is configured we
 * keep the address the page was opened from and swap in the API port, which gives
 * the laptop's LAN address from any device on the same network.
 *
 * Kept as a pure function so the rule can be tested without a browser.
 */
export const API_PORT = 8000

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]']

export function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.includes(hostname.trim().toLowerCase())
}

function isLoopbackUrl(url: string, base: string): boolean {
  try {
    return isLoopbackHost(new URL(url, base).hostname)
  } catch {
    return false
  }
}

export function resolveApiUrl(configured: string | undefined, location: { protocol: string; hostname: string }): string {
  const explicit = (configured ?? '').trim()
  const pageIsLocal = isLoopbackHost(location.hostname)

  // An explicit VITE_API_URL wins, except when it points at this machine and the
  // page was opened from another device: that address can never work there, so
  // fall through to the LAN address instead of breaking the page.
  if (explicit && !(isLoopbackUrl(explicit, `${location.protocol}//${location.hostname}`) && !pageIsLocal)) {
    return explicit.replace(/\/+$/, '')
  }

  return `${location.protocol}//${location.hostname}:${API_PORT}`
}
