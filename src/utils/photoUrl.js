import { API_BASE_URL } from '../services/apiClient'

const isLocalHost = (host) => host === 'localhost' || host === '127.0.0.1'

/**
 * Turns a stored photo reference into a URL the browser can load.
 *
 * Uploaded photos are stored as relative paths (/uploads/room-123.jpg) and live on the API server,
 * so they are loaded from the same API the rest of the admin talks to (VITE_API_URL). When that
 * isn't set, requests go through this site's own origin (the Vite dev proxy forwards /uploads too).
 */
export function resolvePhotoUrl(url) {
  if (!url || typeof url !== 'string') return ''
  if (url.startsWith('data:') || url.startsWith('blob:')) return url

  if (/^https?:\/\//i.test(url)) {
    // Old records saved with a localhost address: point them at the real API when viewed elsewhere
    try {
      const parsed = new URL(url)
      if (isLocalHost(parsed.hostname) && typeof window !== 'undefined' && !isLocalHost(window.location.hostname)) {
        const base = API_BASE_URL || window.location.origin
        return `${base}${parsed.pathname}${parsed.search}`
      }
    } catch {
      /* not a valid URL; use as is */
    }
    return url
  }

  if (url.startsWith('/uploads') || url.startsWith('uploads')) {
    const path = url.startsWith('/') ? url : `/${url}`
    return `${API_BASE_URL}${path}`
  }

  return url
}
